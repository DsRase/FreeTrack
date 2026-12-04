#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
case "${1:-}" in
  enable)
    [ "$(uname -s)" = Linux ] && command -v systemctl >/dev/null || { echo 'Нужен Linux с systemd.' >&2; exit 1; }
    [ -s .secrets/database_url ] || { echo 'Сначала выполните установку.' >&2; exit 1; }
    root=$(pwd -P)
    # The privileged service must not execute a Compose file writable by an unprivileged user.
    sudo install -d -m 700 /etc/freetrack
    tar -C "$root" --exclude=.git --exclude=node_modules --exclude=.venv --exclude=dist -cf - . | sudo tar -C /etc/freetrack -xf -
    sudo chown -R root:root /etc/freetrack
    sudo chmod -R go-w /etc/freetrack
    docker_path=$(command -v docker)
    service=$(mktemp)
    trap 'rm -f "$service"' EXIT
    cat > "$service" <<UNIT
[Unit]
Description=FreeTrack
Requires=docker.service
After=docker.service network-online.target
[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/etc/freetrack
ExecStart=$docker_path compose up -d --wait
ExecStop=$docker_path compose stop
[Install]
WantedBy=multi-user.target
UNIT
    sudo install -m 644 "$service" /etc/systemd/system/freetrack.service
    sudo systemctl daemon-reload
    sudo systemctl enable freetrack.service
    echo 'Автозапуск включён. После обновления явно повторите эту команду для обновления защищённой копии.'
    ;;
  disable)
    sudo systemctl disable freetrack.service
    sudo rm -f /etc/systemd/system/freetrack.service
    sudo systemctl daemon-reload
    echo 'Автозапуск отключён; контейнеры и данные сохранены.'
    ;;
  *) echo 'Использование: ./ops/autostart.sh enable|disable' >&2; exit 2 ;;
esac
