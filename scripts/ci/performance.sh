#!/usr/bin/env bash
set -euo pipefail

# Use a fresh hosted runner. Only the synthetic fixture may use these ports.
[[ "$GITHUB_ACTIONS" == true && "$RUNNER_ENVIRONMENT" == github-hosted ]]
umask 077
mode=${1:-performance}
export CHROME_PATH="$(command -v google-chrome)"
test -x "$CHROME_PATH"
export NEXT_TELEMETRY_DISABLED=1 NEXT_IGNORE_TYPECHECK=true STANDALONE_CSP_SMOKE=1
export DATABASE_URI='mongodb://127.0.0.1:27028/pokeori_standalone_test?replicaSet=audit-rs&directConnection=true'
export REDIS_URL=redis://127.0.0.1:6399/14
export RESEND_API_KEY=re_local_smoke_only
export NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="$(openssl rand -base64 32)"
export PAYLOAD_SECRET="$(openssl rand -hex 32)"
mongo="perf-mongo-$$"
cache="perf-redis-$$"
cleanup() {
  if [[ "$mode" != --security && -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
    bun scripts/ci/performance-summary.ts >> "$GITHUB_STEP_SUMMARY" || echo "::warning::Performance summary unavailable"
  fi
  if [[ -n "$server" ]]; then kill "$server" || true; fi
  docker rm -f "$mongo" "$cache" >/dev/null 2>&1 || true
}
server=''
trap cleanup EXIT

docker run --detach --name "$mongo" -p 127.0.0.1:27028:27028 \
  mongo:8.0@sha256:409c6c0c62512e19f2b24460e17d5114ed147d555ef4b782d72c902cb816c81c \
  --replSet audit-rs --bind_ip_all --oplogSize 50 --port 27028
docker run --detach --name "$cache" -p 127.0.0.1:6399:6379 \
  redis:7-alpine@sha256:7f7d30b7fdd09467bac58198a1f166dd69789d348d4fe859cccb20e0cf287fbe \
  redis-server --save '' --appendonly no
query() {
  docker exec "$mongo" mongosh --port 27028 --quiet --eval "$1"
}
for attempt in {1..30}; do
  if query 'db.runCommand({ping:1})' >/dev/null 2>&1; then break; fi
  sleep 1
done
query 'rs.initiate({_id:"audit-rs", members:[{_id:0, host:"127.0.0.1:27028"}]})'
for attempt in {1..30}; do
  if query 'quit(db.hello().isWritablePrimary ? 0 : 1)'; then break; fi
  sleep 1
done
query 'quit(db.hello().isWritablePrimary ? 0 : 1)'

if [[ "$mode" == --security ]]; then
  unset STANDALONE_CSP_SMOKE NEXT_IGNORE_TYPECHECK
  bun run test:security:integration
  exit 0
fi

POKEORI_DEFENCE_MONGO_SMOKE=1 bun test --timeout 60000 scripts/ci/tower-defence-entry-smoke.test.ts
bun run build:standalone
bun scripts/prepare-production-smoke.ts
bun scripts/prepare-production-smoke.ts --seed-run
start_server() {
  (
    cd .next/standalone
    export NODE_ENV=production HOSTNAME=127.0.0.1 PORT=3112
    exec bun server.js
  ) &
  server=$!
  curl -fsS --retry 20 --retry-connrefused --retry-delay 1 http://127.0.0.1:3112/api/app-version
}
start_server
bun run test:e2e --config playwright.performance.config.ts production-csp
users_before="$(query 'db.getSiblingDB("pokeori_standalone_test").users.countDocuments({})')"
bun run test:e2e --config playwright.performance.config.ts admin-load-test
test "$(query 'db.getSiblingDB("pokeori_standalone_test").users.countDocuments({})')" = "$users_before"
query 'quit(db.getSiblingDB("pokeori_standalone_test").admin_load_test_samples.countDocuments({}) === 0 ? 0 : 1)'
test -z "$(docker exec "$cache" redis-cli -n 14 --scan --pattern 'pokeori:admin-load-test:*:actor:*')"
bun scripts/prepare-production-smoke.ts --seed-pokemon
bun run test:e2e --config playwright.performance.config.ts production-interactions navigation-timings
POKEORI_MOBILE_SOAK="${POKEORI_MOBILE_SOAK:-short}" bun run test:e2e --config playwright.performance.config.ts mobile-soak

# Keep the measured routes at their default sampling rate.
kill "$server"
wait "$server" || true
server=''
export GAME_PERFORMANCE_SAMPLE_RATE=1
start_server
bun run test:e2e --config playwright.performance.config.ts performance-reporting
