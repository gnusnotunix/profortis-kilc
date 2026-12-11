#!/usr/bin/env bash
set -euo pipefail

if [ "$(id -u)" -eq 0 ]; then
  echo "Ошибка: не запускайте этот скрипт от root или через sudo. Используйте обычного пользователя (rootless Podman)." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_DIR="$SCRIPT_DIR/env"
PG_DATA_DIR="$SCRIPT_DIR/data/postgres"
NETWORK_NAME="profortis-net"

SEED_DB=false
if [ "${1:-}" = "--seed" ]; then
  SEED_DB=true
fi

check_env_file() {
  local file="$1"
  if [ ! -f "$file" ]; then
    echo "Ошибка: не найден файл секретов $file" >&2
    exit 1
  fi
  local mode
  mode="$(stat -c '%a' "$file")"
  if [ "$mode" != "600" ] && [ "$mode" != "400" ]; then
    echo "Ошибка: небезопасные права $mode на $file. Выполните: chmod 600 $file" >&2
    exit 1
  fi
}

check_env_file "$ENV_DIR/postgres.env"
check_env_file "$ENV_DIR/backend.env"

mkdir -p "$PG_DATA_DIR"
chmod 700 "$PG_DATA_DIR"
# postgres:16-alpine работает под UID 70 (postgres) внутри контейнера
podman unshare chown 70:70 "$PG_DATA_DIR"

if ! podman network exists "$NETWORK_NAME"; then
  podman network create "$NETWORK_NAME" >/dev/null
fi

echo "[1/5] Сборка минимального образа profortis-backend:latest..."
podman build -f "$REPO_ROOT/server/Containerfile" -t profortis-backend:latest "$REPO_ROOT"

echo "[2/5] Остановка предыдущих контейнеров (если есть)..."
for name in profortis-backend profortis-redis profortis-postgres; do
  if podman container exists "$name"; then
    podman rm -f "$name" >/dev/null
  fi
done

echo "[3/5] Запуск PostgreSQL (только внутренняя сеть, read-only, cap-drop=ALL)..."
podman run -d \
  --name profortis-postgres \
  --network "$NETWORK_NAME" \
  --user 70:70 \
  --cap-drop=ALL \
  --security-opt=no-new-privileges:true \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=64m \
  --tmpfs /var/run/postgresql:rw,noexec,nosuid,size=16m \
  --memory=512m \
  --cpus=1.0 \
  --pids-limit=100 \
  -v "$PG_DATA_DIR:/var/lib/postgresql/data:Z" \
  --env-file "$ENV_DIR/postgres.env" \
  --restart=on-failure:5 \
  docker.io/library/postgres:16-alpine >/dev/null

echo "[4/5] Запуск Redis (только внутренняя сеть, read-only, cap-drop=ALL)..."
podman run -d \
  --name profortis-redis \
  --network "$NETWORK_NAME" \
  --user 999:999 \
  --cap-drop=ALL \
  --security-opt=no-new-privileges:true \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=32m \
  --tmpfs /data:rw,noexec,nosuid,size=64m \
  --memory=192m \
  --cpus=0.5 \
  --pids-limit=50 \
  --restart=on-failure:5 \
  docker.io/library/redis:7-alpine \
  redis-server --save "" --appendonly no --maxmemory 128mb --maxmemory-policy allkeys-lru >/dev/null

echo "Ожидание готовности PostgreSQL..."
for _ in $(seq 1 30); do
  if podman exec profortis-postgres pg_isready -U profortis -d profortis >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

echo "Применение миграций Alembic..."
podman run --rm \
  --network "$NETWORK_NAME" \
  --cap-drop=ALL \
  --security-opt=no-new-privileges:true \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=64m \
  --memory=256m \
  --cpus=0.5 \
  --pids-limit=50 \
  --env-file "$ENV_DIR/backend.env" \
  profortis-backend:latest \
  alembic upgrade head

if [ "$SEED_DB" = true ]; then
  echo "Заполнение базы начальными данными (seed.py)..."
  podman run --rm \
    --network "$NETWORK_NAME" \
    --cap-drop=ALL \
    --security-opt=no-new-privileges:true \
    --read-only \
    --tmpfs /tmp:rw,noexec,nosuid,size=64m \
    --memory=256m \
    --cpus=0.5 \
    --pids-limit=50 \
    --env-file "$ENV_DIR/backend.env" \
    profortis-backend:latest \
    python seed.py
fi

echo "[5/5] Запуск profortis-backend на 127.0.0.1:8000..."
podman run -d \
  --name profortis-backend \
  --network "$NETWORK_NAME" \
  -p 127.0.0.1:8000:8000 \
  --cap-drop=ALL \
  --security-opt=no-new-privileges:true \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=128m \
  --memory=512m \
  --cpus=1.0 \
  --pids-limit=100 \
  --env-file "$ENV_DIR/backend.env" \
  --restart=on-failure:5 \
  --health-cmd='python -c "import urllib.request; urllib.request.urlopen(\"http://127.0.0.1:8000/healthz\", timeout=2)"' \
  --health-interval=30s \
  --health-timeout=5s \
  --health-retries=3 \
  profortis-backend:latest >/dev/null

echo "Готово. Бэкенд слушает только http://127.0.0.1:8000 (внешний доступ — через Cloudflare Tunnel)."
