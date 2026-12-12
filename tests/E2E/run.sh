#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ -f bootstrap/cache/config.php || -f public/hot || ! -f public/build/manifest.json ]]; then
    echo "Use an uncached checkout, stop Vite dev and run bun run build." >&2
    exit 1
fi
export APP_ENV=testing APP_DEBUG=false APP_LOCALE=en DB_CONNECTION=mysql DB_DATABASE=plummo_testing DB_HOST=127.0.0.1 DB_URL='' DB_USERNAME=plummo DB_PASSWORD=local-only
export CACHE_STORE=file SESSION_DRIVER=file SESSION_DOMAIN=null SESSION_SECURE_COOKIE=false BROADCAST_CONNECTION=null QUEUE_CONNECTION=sync MAIL_MAILER=array
export APP_KEY DB_PORT E2E_PORT
APP_KEY="base64:$(php -r 'echo base64_encode(random_bytes(32));')"
storage=$(mktemp -d)
export LARAVEL_STORAGE_PATH="$storage"
mkdir -p "$storage"/{framework/{views,sessions,cache/data},logs,app/private}
cleanup() {
    if [[ -n "${container:-}" ]]; then docker stop -t 2 "$container" >/dev/null || true; fi
    rm -rf -- "$storage"
}
container=""
trap cleanup EXIT
if [[ "${GITHUB_ACTIONS:-}" == true ]]; then
    DB_PORT=3306
else
    container=$(docker run --rm -d --tmpfs /var/lib/mysql -p 127.0.0.1::3306 -e MYSQL_DATABASE="$DB_DATABASE" -e MYSQL_USER="$DB_USERNAME" -e MYSQL_PASSWORD="$DB_PASSWORD" -e MYSQL_RANDOM_ROOT_PASSWORD=yes mysql:8.4)
    DB_PORT=$(docker port "$container" 3306/tcp | cut -d: -f2)
    for attempt in {1..60}; do
        if docker exec "$container" mysql -h127.0.0.1 -uplummo -plocal-only plummo_testing -e 'SELECT 1' >/dev/null 2>&1; then break; fi
        if (( attempt == 60 )); then echo "MySQL did not start" >&2; exit 1; fi
        sleep 1
    done
fi
E2E_PORT=$(node -e 'const s=require("net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')
export APP_URL="http://127.0.0.1:$E2E_PORT"
[[ "$DB_PORT" =~ ^[0-9]+$ && "$E2E_PORT" =~ ^[0-9]+$ ]]
php artisan migrate --force --quiet
php tests/E2E/control.php seed
node node_modules/@playwright/test/cli.js test -c tests/E2E/playwright.config.mjs "$@"
