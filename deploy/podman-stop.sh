#!/usr/bin/env bash
set -euo pipefail

if [ "$(id -u)" -eq 0 ]; then
  echo "Ошибка: не запускайте этот скрипт от root или через sudo." >&2
  exit 1
fi

for name in profortis-cloudflared profortis-backend profortis-redis profortis-postgres; do
  if podman container exists "$name"; then
    podman rm -f "$name" >/dev/null
    echo "Остановлен и удалён контейнер $name"
  fi
done
