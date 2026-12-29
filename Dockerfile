# syntax=docker/dockerfile:1

# Bun is the package manager, build runtime, and production runtime. Keep the
# image on the same stable patch used by packageManager in package.json.
FROM mirror.gcr.io/oven/bun:1.5.0-alpine@sha256:7e147893b5d516a55e86dddb9e2613c9ff255533f43d88ae870f5fc86e897645 AS base
WORKDIR /app

# Keep the package-manager, build, and runtime image on one exact Bun release.
RUN test "$(bun --version)" = "1.5.0"

# Apply current Alpine security updates while keeping the Bun base image pinned.
RUN apk upgrade --no-cache && apk add --no-cache libc6-compat

# Copy lockfiles before application source so dependency installation is reused
# unless the dependency graph changes. The cache mount retains Bun's package
# downloads even when the dependency layer must be rebuilt.
FROM base AS deps
COPY package.json bun.lock ./
RUN --mount=type=cache,id=pokeori-bun-cache,target=/root/.bun/install/cache,sharing=locked \
    NODE_ENV=development bun install --frozen-lockfile

# Generate the image revision list outside the compiler stage. Artwork changes
# rebuild this small asset stage without rerunning the Next.js compiler.
FROM base AS assets
WORKDIR /app
COPY public ./public
COPY scripts/generate-game-image-manifest.ts ./scripts/generate-game-image-manifest.ts
COPY src/utilities/image-manifest.ts ./src/utilities/image-manifest.ts
COPY src/utilities/public-assets.ts ./src/utilities/public-assets.ts
RUN bun scripts/generate-game-image-manifest.ts public

FROM base AS builder

COPY --from=deps /app/node_modules ./node_modules
# Public assets are copied directly into the runner. Only battle animation
# assets are mounted during compilation for their content-derived cache revision.
COPY package.json next.config.mjs tsconfig.json postcss.config.mjs ./
COPY src ./src
COPY icons-new ./icons-new

ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_IGNORE_TYPECHECK=true
ENV POKEORI_BUILD_LIBC=musl
# GitHub Actions supplies the production build key through the BuildKit file
# mount below. Local Docker builds can provide the same key. Never compile a
# production image with a public placeholder key (Next embeds it in output).
RUN --mount=type=bind,source=public/battle-animations,target=/app/public/battle-animations,readonly \
    --mount=type=secret,id=NEXT_SERVER_ACTIONS_ENCRYPTION_KEY,required=false \
    --mount=type=cache,id=pokeori-next-cache,target=/app/.next/cache,sharing=locked \
    export DATABASE_URI="${DATABASE_URI:-mongodb://127.0.0.1:27017/pokeori}" && \
    export PAYLOAD_SECRET="${PAYLOAD_SECRET:-pokeori-build-only-placeholder}" && \
    export RESEND_API_KEY="${RESEND_API_KEY:-re_pokeori-build-only-placeholder}" && \
    export REDIS_URL="${REDIS_URL:-redis://127.0.0.1:6379}" && \
    export NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="${NEXT_SERVER_ACTIONS_ENCRYPTION_KEY:-$(cat /run/secrets/NEXT_SERVER_ACTIONS_ENCRYPTION_KEY 2>/dev/null)}" && \
    { test -n "$NEXT_SERVER_ACTIONS_ENCRYPTION_KEY" || { echo 'Set NEXT_SERVER_ACTIONS_ENCRYPTION_KEY as a GitHub Actions secret.' >&2; exit 1; }; } && \
    bun --bun next build --turbopack

# Production image: Bun runs the generated standalone Next.js server.
FROM base AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV POKEORI_PUBLIC_DIR=/app/public

RUN addgroup -S pokeori && \
    adduser -S pokeori -u 1001 -G pokeori

COPY --chown=pokeori:pokeori public ./public
COPY --from=assets --chown=pokeori:pokeori /app/public/game-image-manifest.json ./public/game-image-manifest.json

COPY --from=builder --chown=pokeori:pokeori /app/.next/standalone ./
COPY --from=builder --chown=pokeori:pokeori /app/.next/static ./.next/static

# Seed a writable mount point for Coolify's persistent Next image-optimizer cache.
RUN mkdir -p /app/.next/cache/images && \
    chown -R pokeori:pokeori /app/.next/cache

USER pokeori

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD wget -q -T 10 -O /dev/null http://127.0.0.1:3000/api/health || exit 1

CMD ["bun", "server.js"]

FROM runner AS native-builder
COPY --chown=pokeori:pokeori scripts/prepare-native-image-cache.ts /tmp/prepare-native-image-cache.ts

# Edge Open Graph rendering is unused here and triggers a Bun 1.5 verifier
# error. Retain the traced files for dependencies that resolve at runtime.
RUN bun /tmp/prepare-native-image-cache.ts && \
    bun compile ./server.js '.next/server/**/*.js' \
    --asset .next --asset public --asset node_modules/@img \
    --external '*/@vercel/og/index.edge.js' --aot-allow-code-from-disk \
    --outfile /tmp/pokeori-aot

FROM runner AS native-runner
COPY --from=native-builder --chown=pokeori:pokeori /tmp/pokeori-aot /app/pokeori-aot
CMD ["/app/pokeori-aot"]
