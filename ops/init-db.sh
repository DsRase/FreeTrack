#!/bin/sh
set -eu
password=$(cat /run/secrets/db_app_password)
psql --set=ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set=app_password="$password" <<'SQL'
CREATE ROLE freetrack LOGIN PASSWORD :'app_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
ALTER DATABASE freetrack OWNER TO freetrack;
SQL
