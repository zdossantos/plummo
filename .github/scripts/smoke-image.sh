#!/usr/bin/env bash
set -euo pipefail

export APP_IMAGE="${1:?Usage: smoke-image.sh IMAGE}"
export APP_KEY='base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
export DB_HOST=mysql DB_USERNAME=plummo_test DB_PASSWORD=plummo-smoke-only
export REDIS_HOST=unused REDIS_PASSWORD=unused REVERB_APP_KEY=unused REVERB_APP_SECRET=unused

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
workspace="$(mktemp -d)"
compose=(docker compose --env-file /dev/null --project-name "plummo-smoke-$$" \
    -f "$root/compose.production.yaml" -f "$workspace/testing.yaml")

cat > "$workspace/testing.yaml" <<'YAML'
services:
  mysql:
    image: mysql:8.4.10
    tmpfs: [/var/lib/mysql]
    environment:
      MYSQL_DATABASE: plummo_testing
      MYSQL_USER: ${DB_USERNAME}
      MYSQL_PASSWORD: plummo-smoke-only
      MYSQL_RANDOM_ROOT_PASSWORD: 'yes'
    healthcheck:
      test: ['CMD-SHELL', 'MYSQL_PWD="$$MYSQL_PASSWORD" mysql -h 127.0.0.1 -u "$$MYSQL_USER" "$$MYSQL_DATABASE" -e "SELECT 1"']
      interval: 2s
      timeout: 5s
      retries: 45
  migrate:
    depends_on:
      mysql:
        condition: service_healthy
    environment:
      DB_DATABASE: plummo_testing
  web:
    environment:
      DB_DATABASE: plummo_testing
      LOG_CHANNEL: stderr
      CACHE_STORE: array
      SESSION_DRIVER: array
      QUEUE_CONNECTION: sync
YAML

cleanup() {
    "${compose[@]}" down --volumes >/dev/null
    rm -f "$workspace/testing.yaml"
    rmdir "$workspace"
}
trap cleanup EXIT

# MySQL is ready but the bad credentials must fail the one-shot migration.
if DB_PASSWORD=wrong "${compose[@]}" up -d web; then
    echo 'The web service was allowed to start after a failed migration.' >&2
    exit 1
fi
migration="$("${compose[@]}" ps -aq migrate)"
[[ -n "$migration" && "$(docker inspect --format '{{.State.Status}}' "$migration")" == exited ]]
[[ "$(docker inspect --format '{{.State.ExitCode}}' "$migration")" == 1 ]]
[[ -z "$("${compose[@]}" ps --status running -q web)" ]]

"${compose[@]}" up --wait --wait-timeout 120 web
"${compose[@]}" exec -T web php -r 'echo "Runtime PHP ", PHP_VERSION, PHP_EOL; exit(PHP_VERSION_ID >= 80427 ? 0 : 1);'
"${compose[@]}" exec -T web sh -ec '
    test -s public/build/manifest.json
    test ! -e .env
    test ! -e node_modules
    test ! -e .git
    test ! -d vendor/laravel/tinker
    test -d storage/app/private
    test -d storage/framework/views
    curl -fsS http://127.0.0.1/join >/dev/null
    curl -fsS http://127.0.0.1/host >/dev/null
'
rooms="$("${compose[@]}" exec -T mysql sh -ec '
    MYSQL_PWD="$MYSQL_PASSWORD" mysql -u "$MYSQL_USER" "$MYSQL_DATABASE" -Nse "SELECT COUNT(*) FROM rooms"
')"
[[ "$rooms" == 1 ]]
echo 'A failed migration blocks web startup. After successful migrations, the image can create a room.'
