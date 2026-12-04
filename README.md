# FreeTrack

Личный таск-трекер для самостоятельного размещения: задачи, проекты и расписание хранятся на вашем компьютере или сервере. Текущий этап рассчитан на одного владельца.

## Установка

Целевые системы — x86-64 Ubuntu LTS, Debian stable, Fedora и Arch Linux; чистая установка и перезагрузка на них пока не проверены. Нужны Docker Engine с плагином Compose, OpenSSL, доступ к реестрам образов и интернет при сборке. Подготовьте не менее 2 ГБ ОЗУ и место под изображения и резервные копии. Запускать команды следует из клона в файловой системе Linux. Доступ к Docker фактически даёт права администратора хоста.

```sh
./install.sh
docker compose exec app python -m freetrack.cli set-password
```

Пароль вводится в терминале, не в аргументах. Откройте http://localhost:8080. Повторный запуск сохраняет тома и секреты. Для установки недостающих пакетов из подписанного системного репозитория запустите `./install.sh --install-deps`; потребуется sudo. Пакеты: Ubuntu 24.04 — `docker.io`, `docker-compose-v2`; Debian 13 — `docker.io`, `docker-compose`; Fedora — `moby-engine`, `docker-compose`; Arch — `docker`, `docker-compose`. Во всех случаях нужен `openssl`. Имена и доступность могут отличаться в других версиях. Если Docker уже установлен без Compose, установите совместимый плагин из источника Docker самостоятельно: установщик не заменяет существующий Docker.

После свежей установки Docker доступ к сокету может требовать отдельной настройки. Например, администратор может явно добавить пользователя в группу командой `sudo usermod -aG docker "$USER"`, затем нужно выйти из системы и войти снова и повторить `./install.sh`. Членство в группе `docker` даёт фактически права root. В WSL после изменения группы выполните `wsl --shutdown` и запустите дистрибутив заново. При ошибке сборки проверьте наличие `frontend/package-lock.json`.

### Windows и WSL 2

Целевые системы — Windows 11 и Windows Server 2022/2025 x86-64 с включённой виртуализацией. В PowerShell от имени администратора из клона выполните `./install.ps1`. При первом запуске создаётся отдельный дистрибутив Ubuntu с именем `FreeTrack`. Если Windows запросит перезагрузку, перезагрузитесь, завершите первичную настройку пользователя Ubuntu и повторите команду. При необходимости установите зависимости через `./install.ps1 -InstallDeps`. Установка пакетов использует sudo внутри Ubuntu; пользователь должен иметь доступ к Docker. Если система требует повторного входа после изменения группы Docker, завершите WSL командой `wsl --shutdown` и повторите установку.

Секреты и рабочая копия находятся в `~/.local/share/freetrack` внутри выделенного WSL; повторный запуск обновляет файлы приложения, сохраняя `.env`, секреты и тома. Пароль владельца задаётся в Ubuntu: `cd ~/.local/share/freetrack && docker compose exec app python -m freetrack.cli set-password`. Локальный адрес — http://localhost:8080.

Автозапуск необязателен. Для него включите systemd в `/etc/wsl.conf` дистрибутива, добавив `[boot]` и `systemd=true`, затем выполните `wsl --shutdown` и запустите `./install.ps1 -EnableAutostart` в PowerShell от администратора под учётной записью владельца дистрибутива. Введите её пароль в штатном запросе Windows: задача `FreeTrack` запускается при загрузке без входа пользователя, удерживает WSL активным и запускает защищённую службу. После изменения конфигурации или обновления повторите `-EnableAutostart`. Для отключения выполните `./install.ps1 -DisableAutostart`; база и контейнеры сохраняются. Настройка WSL: [Windows Server](https://learn.microsoft.com/en-us/windows/wsl/install-on-server), [systemd в WSL](https://learn.microsoft.com/en-us/windows/wsl/systemd/).

Для публичного доступа в режиме NAT сначала настройте внутри Linux `.env` по примеру ниже и убедитесь в готовности DNS и TLS. Затем выполните `./install.ps1 -EnableAutostart -Public` от администратора. Установщик создаёт только правила TCP 80/443 шлюза и соответствующий portproxy; задача обновляет адрес WSL каждые 30 секунд. Порты не должны быть заняты существующим portproxy. Возврат к локальному режиму: верните локальные настройки `.env` и выполните `./install.ps1 -EnableAutostart` без `-Public` либо отключите автозапуск. Удаляются только управляемые этим установщиком правила.

Установка, перезагрузка без входа и внешний HTTPS на перечисленных версиях Windows ещё не прошли приёмку. До эксплуатации проверьте холодную загрузку, состояние задачи и службы, изменение адреса WSL и доступ по HTTPS с другого узла.

## Конфигурация и безопасность

Конфигурация Compose читается из `.env`, секреты генерируются в `.secrets/`. Сохраните файл `.env` и каталог `.secrets` в защищённом месте; `.secrets/s3.env` содержит ключи SeaweedFS. Доступ к каталогу закрыт другим локальным пользователям; владельцу Docker и root секреты доступны. Не публикуйте его и не отправляйте диагностические архивы целиком. Сброс пароля владельца выполняется той же командой `set-password`. При отсутствии `.secrets` установщик отказывается создавать новые ключи, если обнаружит любой том Compose с именем сервиса тома `db` или `s3`, в том числе другого проекта: проверьте данные и восстановите согласованные секреты из копии. Неполный существующий `.secrets` тоже требует восстановления; не удаляйте его на работающем экземпляре.

По умолчанию открыт только шлюз на loopback портах 8080 и 8443, остальные сервисы доступны только внутри сети Compose. HTTP-порт используется локально; порт 8443 в локальном режиме не обслуживает HTTPS. На хосте с несколькими пользователями внутреннюю сеть Docker следует считать доверенной: SeaweedFS mini также поднимает внутренние административные интерфейсы. Секреты S3 обязательны: без них SeaweedFS может работать без авторизации.

Для публичного HTTPS заранее направьте DNS домена на хост, разрешите входящие TCP 80 и 443 и проверьте доступность ACME. Создайте `.env`, подставив собственный домен:

```dotenv
APP_ORIGIN=https://tracker.example.org
COOKIE_SECURE=true
CADDY_SITE=tracker.example.org
HTTP_BIND=0.0.0.0:80
HTTPS_BIND=0.0.0.0:443
```

Затем повторите `./install.sh`. Перед запуском установщик проверяет, что при привязке вне `127.0.0.1` домен, HTTPS origin и защищённые cookie согласованы; `-Public` также требует показанные привязки портов 80 и 443. Прямой вызов `docker compose` эту проверку обходит. Caddy получает сертификат ACME и перенаправляет HTTP на HTTPS; убедитесь, что сертификат выдан и сайт доступен с другого устройства. Не открывайте внешний порт при локальных настройках `CADDY_SITE` или `COOKIE_SECURE=false`: HTTP может стать доступен извне. При ошибке верните локальные значения и закройте внешний доступ. Порядок настройки Windows NAT описан выше; публичное развёртывание WSL пока не подтверждено.

Альтернативный приватный S3 задаётся в `.env` через `S3_ENDPOINT_URL`, `S3_BUCKET`, `S3_REGION`; ключи — файлы `.secrets/s3_access_key` и `.secrets/s3_secret_key`. Создайте бакет заранее, ограничьте права ключа этим бакетом и используйте HTTPS для внешнего endpoint. При запуске приложение проверяет существование бакета. Локальный SeaweedFS остаётся запущенным. Последующая недоступность S3 не должна останавливать работу с задачами.

Автозапуск по умолчанию выключен. На Linux с systemd явно включите его через `./ops/autostart.sh enable`; отключите через `./ops/autostart.sh disable`. Служба использует защищённую root копию конфигурации в `/etc/freetrack`; после обновления или изменения конфигурации повторите команду enable. Без неё после перезагрузки выполните `docker compose up -d --wait`. На Windows используется отдельная задача Планировщика, как описано выше; холодная загрузка не проверена.

## Эксплуатация

```sh
docker compose ps
docker compose logs --tail=100 app gateway
curl -fsS http://localhost:8080/health/live
curl -fsS http://localhost:8080/health/ready
docker compose stop
docker compose up -d --wait
```

`ready` проверяет готовность основного приложения; доступность хранилища проверяется отдельно. Логи могут содержать технические сведения: проверьте их перед передачей. Не используйте `docker compose down -v`: это удаляет данные.

### Резервная копия и восстановление

Остановите записи и приложение перед копированием. Следующий пример предполагает имя Compose-проекта `freetrack` и локальный SeaweedFS; предварительно убедитесь в имени тома через `docker volume ls`. Каталог копии должен быть приватным и находиться вне репозитория; шифруйте его при хранении вне доверенного хоста. Для внешнего S3 делайте согласованную копию бакета штатными средствами провайдера вместо архива тома.

```sh
umask 077
mkdir -p ../freetrack-backup
docker compose stop gateway app
docker compose exec -T db pg_dump -U bootstrap -d freetrack -Fc > ../freetrack-backup/db.dump
docker compose stop s3
docker run --rm -v freetrack_s3:/data:ro -v "$(realpath ../freetrack-backup):/backup" alpine:3.22 tar -czf /backup/s3.tgz -C /data .
cp -a .secrets ../freetrack-backup/
# Если используется .env, скопируйте и его.
docker compose up -d --wait
```

Для восстановления используйте чистый изолированный экземпляр той же версии: сначала остановите его gateway и app, восстановите `.secrets` и `.env` из той же копии, затем запустите только db. Восстановление заменяет данные целевого экземпляра; не выполняйте его на рабочем томе без отдельной проверенной копии. В чистый пустой том S3 распакуйте архив через `docker run --rm -v ИМЯ_ЦЕЛЕВОГО_ТОМА:/data -v "$(realpath ../freetrack-backup):/backup:ro" alpine:3.22 tar -xzf /backup/s3.tgz -C /data`. В базу восстановите дамп командой `docker compose exec -T db pg_restore -U bootstrap -d freetrack --clean --if-exists < ../freetrack-backup/db.dump`, затем `docker compose up -d --wait`. Проверьте вход, задачи и выборочное получение изображений. Redis пересоздаётся без копии. Сценарий восстановления пока не проверен на чистой машине.

Перед обновлением запишите текущую версию Git и сделайте согласованную копию. Перейдите на выбранную версию и выполните `./install.sh`: миграции выполняются до запуска API. При ошибке остановите стек, восстановите прежние версию и согласованные БД, S3, конфигурацию и секреты. Нельзя считать обратную миграцию безопасной без проверки.

## Разработка

Для backend: `cd backend && uv sync --locked`; задайте `DATABASE_URL` для отдельной PostgreSQL и `APP_ORIGIN` для frontend, выполните `uv run alembic upgrade head`, `uv run python -m freetrack.cli set-password` и `uv run uvicorn freetrack.main:app --no-proxy-headers --no-access-log`. Тесты: `uv run pytest`; не используйте рабочую базу. Для интерфейса: `cd frontend && npm ci && npm run dev`; адрес разработки явно разрешается настройкой backend `DEV_ORIGIN`. Контракт API доступен в `/api/v1/openapi.json`. Точный набор функций и незавершённые проверки описаны в `openspec/changes/build-self-hosted-task-tracker/tasks.md`.

Для MCP создайте в настройках токен чтения или записи, сохраните его в отдельном файле с правами `0600` и укажите клиенту команду:

```json
{
  "command": "uv",
  "args": ["--directory", "/abs/path/backend", "run", "--locked", "freetrack-mcp"],
  "env": {
    "FREETRACK_API_URL": "https://tracker.example.org",
    "FREETRACK_TOKEN_FILE": "/abs/path/token"
  }
}
```

URL задаётся без `/api/v1`. Очистка зависших загрузок изображений выполняется приложением каждые 15 минут; вручную её можно запустить командой `docker compose exec -T app freetrack-attachments-cleanup`.

Примеры REST для локального экземпляра. Для входа подготовьте приватный файл `login.json` с содержимым `{"password":"ваш пароль"}`; cookie и возвращённый `csrf_token` также нужно хранить как секреты:

```sh
curl -sS -c cookies.txt -H 'Origin: http://localhost:8080' -H 'Content-Type: application/json' --data-binary @login.json http://localhost:8080/api/v1/auth/login
curl -sS -b cookies.txt 'http://localhost:8080/api/v1/tasks?status=todo&limit=20'
curl -sS -b cookies.txt 'http://localhost:8080/api/v1/tasks?status=todo&limit=20&cursor=NEXT_CURSOR'
curl -sS -b cookies.txt -H 'Origin: http://localhost:8080' -H 'X-CSRF-Token: CSRF_TOKEN' -H 'Content-Type: application/json' -H 'Idempotency-Key: UNIQUE_KEY' -d '{"title":"Пример"}' http://localhost:8080/api/v1/tasks
curl -sS -X PATCH -b cookies.txt -H 'Origin: http://localhost:8080' -H 'X-CSRF-Token: CSRF_TOKEN' -H 'Content-Type: application/json' -d '{"version":1,"title":"Новое название"}' http://localhost:8080/api/v1/tasks/TASK_ID
```

Подставьте `next_cursor` из предыдущего ответа, уникальный ключ создания, ID задачи и её текущую `version`. Повтор идентичного создания с тем же ключом возвращает прежний результат в течение 24 часов; устаревшая версия при изменении даёт HTTP 409. В публичной установке замените адрес и Origin на HTTPS-адрес экземпляра.

Для приёмки чистой установки используйте отдельную виртуальную машину без существующих томов Compose `db` и `s3` и отдельную копию репозитория. Например, запустите `COMPOSE_PROJECT_NAME=freetrack-check HTTP_BIND=127.0.0.1:18080 HTTPS_BIND=127.0.0.1:18443 APP_ORIGIN=http://localhost:18080 ./install.sh`, задайте пароль через `docker compose -p freetrack-check exec app python -m freetrack.cli set-password`, проверьте `curl -fsS http://localhost:18080/health/ready` и вход. Повторите установку с теми же переменными и проверьте сохранение данных; проверьте состояние через `docker compose -p freetrack-check ps`. Тестовый проект создаёт собственные тома. Перед очисткой явно проверьте имя проекта и томов; не используйте команды удаления томов на рабочем проекте.
