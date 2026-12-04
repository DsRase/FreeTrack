#!/bin/sh
set -eu
cd "$(dirname "$0")"
[ "$(uname -m)" = x86_64 ] || { echo 'Поддерживается только x86-64.' >&2; exit 1; }
[ "$(uname -s)" = Linux ] || { echo 'Нужен Linux или WSL 2.' >&2; exit 1; }
. /etc/os-release
case "$ID" in ubuntu|debian|fedora|arch) ;; *) echo "ОС $ID не поддерживается." >&2; exit 1;; esac
if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1 || ! command -v openssl >/dev/null 2>&1; then
  if [ "${1:-}" != --install-deps ]; then
    echo 'Для установки недостающих пакетов из системного репозитория запустите ./install.sh --install-deps.' >&2
    exit 1
  fi
  if command -v docker >/dev/null 2>&1 && ! docker compose version >/dev/null 2>&1; then
    echo 'Docker уже установлен, но Compose недоступен. Установите Compose из того же источника, что и Docker, и повторите запуск.' >&2
    exit 1
  fi
  if ! command -v docker >/dev/null 2>&1; then
    case "$ID" in
      ubuntu) sudo apt-get update; sudo apt-get install -y docker.io docker-compose-v2 openssl ;;
      debian) sudo apt-get update; sudo apt-get install -y docker.io docker-compose openssl ;;
      fedora) sudo dnf install -y moby-engine docker-compose openssl ;;
      arch) sudo pacman -S --needed docker docker-compose openssl ;;
    esac
    sudo systemctl enable --now docker
  elif ! command -v openssl >/dev/null 2>&1; then
    case "$ID" in
      ubuntu|debian) sudo apt-get update; sudo apt-get install -y openssl ;;
      fedora) sudo dnf install -y openssl ;;
      arch) sudo pacman -S --needed openssl ;;
    esac
  fi
fi
command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1 || { echo 'Docker или Compose недоступен.' >&2; exit 1; }
docker info >/dev/null 2>&1 || { echo 'Docker недоступен текущему пользователю. Настройте доступ к Docker и повторите установку; см. README.' >&2; exit 1; }
command -v openssl >/dev/null 2>&1 || { echo 'Установите openssl.' >&2; exit 1; }
umask 077
if [ ! -e .secrets ]; then
  # Only the selected Compose project can reuse these credentials and volumes.
  compose_env=$(docker compose config --no-env-resolution --environment)
  project=$(printf '%s\n' "$compose_env" | sed -n 's/^COMPOSE_PROJECT_NAME=//p')
  [ -n "$project" ] || { echo 'Не удалось определить имя проекта Compose.' >&2; exit 1; }
  volumes=$(docker volume ls -q)
  for volume in db s3; do
    existing=$(docker volume ls -q --filter "label=com.docker.compose.project=$project" --filter "label=com.docker.compose.volume=$volume")
    if [ -n "$existing" ] || printf '%s\n' "$volumes" | grep -Fxq "${project}_${volume}"; then
      echo "У проекта $project уже есть том $volume; восстановите согласованные .secrets из копии." >&2
      exit 1
    fi
  done
  temp=$(mktemp -d .secrets.tmp.XXXXXX)
  trap 'rm -rf "$temp"' EXIT HUP INT TERM
  for key in db_admin_password db_app_password s3_access_key s3_secret_key; do
    openssl rand -hex 32 > "$temp/$key"
  done
  printf 'postgresql+psycopg://freetrack:%s@db:5432/freetrack' "$(cat "$temp/db_app_password")" > "$temp/database_url"
  printf 'AWS_ACCESS_KEY_ID=%s\nAWS_SECRET_ACCESS_KEY=%s\n' "$(cat "$temp/s3_access_key")" "$(cat "$temp/s3_secret_key")" > "$temp/s3.env"
  chmod 644 "$temp/database_url" "$temp/s3_access_key" "$temp/s3_secret_key" "$temp/db_admin_password" "$temp/db_app_password"
  mv -T "$temp" .secrets
  trap - EXIT HUP INT TERM
fi
for key in db_admin_password db_app_password s3_access_key s3_secret_key database_url s3.env; do
  [ -s ".secrets/$key" ] || { echo "Отсутствует .secrets/$key; восстановите согласованные секреты из копии." >&2; exit 1; }
done
# Compose bind mounts retain host permissions; the private parent keeps these files local.
chmod 700 .secrets
chmod 644 .secrets/database_url .secrets/s3_access_key .secrets/s3_secret_key .secrets/db_admin_password .secrets/db_app_password
sh ./ops/validate-network.sh
docker compose config --quiet
docker compose up -d --build --wait
origin=$(docker compose config --environment | sed -n 's/^APP_ORIGIN=//p' | head -n 1)
printf '%s\n' 'Стек готов.' 'При первом запуске задайте пароль владельца: docker compose exec app python -m freetrack.cli set-password' "Адрес: ${origin:-http://localhost:8080}"
