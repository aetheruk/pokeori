#!/usr/bin/env bash
set -euo pipefail

work=$(mktemp -d)
prefix="pokeori-native-smoke-$$"
image="$prefix:local"
app="$prefix-app"
db="$prefix-mongo"
redis="$prefix-redis"
cleanup() {
  status=$?
  if [ "$status" -ne 0 ]; then
    docker logs --tail 150 "$app" 2>/dev/null || true
  fi
  docker rm -f "$app" "$db" "$redis" >/dev/null 2>&1 || true
  docker network rm "$prefix" >/dev/null 2>&1 || true
  docker image rm "$image" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

# This image is never pushed. Only one-use local test values reach the build.
openssl rand -base64 32 > "$work/server-actions-key"
docker build --platform linux/amd64 --target native-runner \
  --secret "id=NEXT_SERVER_ACTIONS_ENCRYPTION_KEY,src=$work/server-actions-key" \
  --tag "$image" .
test "$(docker image inspect -f '{{json .Config.Cmd}}' "$image")" = '["/app/pokeori-aot"]'

docker network create "$prefix" >/dev/null
docker run --detach --name "$db" --network "$prefix" --network-alias mongo \
  mongo:8.0 --replSet native-smoke --bind_ip_all >/dev/null
docker run --detach --name "$redis" --network "$prefix" --network-alias redis \
  redis:7-alpine redis-server --save '' --appendonly no >/dev/null

for attempt in {1..60}; do
  if docker exec "$db" mongosh --quiet --eval 'quit(db.adminCommand({ping:1}).ok ? 0 : 1)' >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
docker exec "$db" mongosh --quiet --eval \
  'quit(rs.initiate({_id:"native-smoke",members:[{_id:0,host:"mongo:27017"}]}).ok ? 0 : 1)'

docker run --detach --name "$app" --network "$prefix" --publish 127.0.0.1::3000 \
  -e 'DATABASE_URI=mongodb://mongo:27017/pokeori_smoke?replicaSet=native-smoke' \
  -e 'REDIS_URL=redis://redis:6379' \
  -e 'PAYLOAD_SECRET=pokeori-native-smoke-only' \
  -e 'RESEND_API_KEY=re_local_smoke_only' \
  -e "NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=$(cat "$work/server-actions-key")" \
  "$image" >/dev/null
base="http://$(docker port "$app" 3000/tcp)"
for attempt in {1..90}; do
  if curl --fail --silent --max-time 5 "$base/api/health" > "$work/health"; then
    break
  fi
  sleep 1
done
jq -e '.status == "ok" and .dependencies.mongo and .dependencies.mongoTransactions and .dependencies.dragonfly' "$work/health"
version=$(jq -r .version package.json)
curl -fsS --max-time 20 "$base/api/app-version" | jq -e --arg version "$version" '.version == $version'
for path in /auth /admin/login /admin/create-first-user /api/game-images /game-image-manifest.json /fallback/skills/artisan-v2.png; do
  status=$(curl -sS --max-time 30 -o /dev/null -w '%{http_code}' "$base$path")
  printf '%s %s\n' "$status" "$path"
  test "$status" = 200
done
css=$(docker exec "$app" sh -c 'find /app/.next/static -name "*.css" | head -n 1')
test -n "$css"
curl -fsS --max-time 20 -o /dev/null "$base/_next/${css#/app/.next/}"
curl -fsS --max-time 30 -D "$work/image-headers" -o "$work/image" \
  "$base/_next/image?url=%2Ffallback%2Fskills%2Fartisan-v2.png&w=64&q=75"
grep -qi '^content-type: image/' "$work/image-headers"
curl -fsS --max-time 30 -D "$work/cached-image-headers" -o "$work/cached-image" \
  "$base/_next/image?url=%2Ffallback%2Fskills%2Fartisan-v2.png&w=64&q=75"
grep -Eqi '^x-nextjs-cache: HIT[[:space:]]*$' "$work/cached-image-headers"
cmp "$work/image" "$work/cached-image"
echo 'Native server, transactional database, Redis, auth, CMS and image optimisation passed.'
