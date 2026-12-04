#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
config=$(mktemp)
trap 'rm -f "$config"' EXIT HUP INT TERM
docker compose config --environment > "$config" 2>/dev/null || { echo 'Не удалось прочитать конфигурацию Compose.' >&2; exit 1; }
value() { awk -v key="$1" 'index($0, key "=") == 1 { print substr($0, length(key) + 2); exit }' "$config"; }
http=$(value HTTP_BIND); http=${http:-127.0.0.1:8080}
https=$(value HTTPS_BIND); https=${https:-127.0.0.1:8443}
public=false
case "$http" in 127.0.0.1:*) ;; *) public=true ;; esac
case "$https" in 127.0.0.1:*) ;; *) public=true ;; esac
if [ "${1:-}" = --public ]; then
  [ "$http" = 0.0.0.0:80 ] && [ "$https" = 0.0.0.0:443 ] || { echo 'Windows NAT требует HTTP_BIND=0.0.0.0:80 и HTTPS_BIND=0.0.0.0:443.' >&2; exit 1; }
  public=true
fi
if [ "$public" = true ]; then
  site=$(value CADDY_SITE)
  case "$site" in ''|.*|*.|*..*|*[!a-zA-Z0-9.-]*|localhost) echo 'Для публичного доступа укажите доменное имя в CADDY_SITE.' >&2; exit 1 ;; esac
  case "$site" in *.*) ;; *) echo 'Для публичного доступа укажите полное доменное имя в CADDY_SITE.' >&2; exit 1 ;; esac
  [ "$(value APP_ORIGIN)" = "https://$site" ] && [ "$(value COOKIE_SECURE)" = true ] || { echo 'Для публичного доступа согласуйте APP_ORIGIN=https://<CADDY_SITE> и COOKIE_SECURE=true.' >&2; exit 1; }
fi
