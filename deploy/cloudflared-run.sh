#!/usr/bin/env bash
set -euo pipefail

if [ "$(id -u)" -eq 0 ]; then
  echo "Ошибка: не запускайте этот скрипт от root или через sudo." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="$SCRIPT_DIR/env/cloudflared.env"
NETWORK_NAME="profortis-net"

if [ ! -f "$ENV_FILE" ]; then
  echo "Ошибка: не найден $ENV_FILE" >&2
  exit 1
fi

mode="$(stat -c '%a' "$ENV_FILE")"
if [ "$mode" != "600" ] && [ "$mode" != "400" ]; then
  echo "Ошибка: небезопасные права $mode на $ENV_FILE. Выполните: chmod 600 $ENV_FILE" >&2
  exit 1
fi

if ! podman network exists "$NETWORK_NAME"; then
  podman network create "$NETWORK_NAME" >/dev/null
fi

if podman container exists profortis-cloudflared; then
  podman rm -f profortis-cloudflared >/dev/null
fi

podman run -d \
  --name profortis-cloudflared \
  --network "$NETWORK_NAME" \
  --cap-drop=ALL \
  --security-opt=no-new-privileges:true \
  --read-only \
  --memory=128m \
  --cpus=0.5 \
  --pids-limit=50 \
  --env-file "$ENV_FILE" \
  --restart=on-failure:5 \
  docker.io/cloudflare/cloudflared:latest \
  tunnel --no-autoupdate run >/dev/null

echo "Cloudflare Tunnel запущен в контейнере profortis-cloudflared (сеть $NETWORK_NAME)."
