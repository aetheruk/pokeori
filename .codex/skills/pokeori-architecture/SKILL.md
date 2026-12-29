---
name: pokeori-architecture
description: >-
  Use this skill when modifying Pokeori navigation, client state, API sync,
  server actions, database queries, bundle boundaries, battle/mini-game engines,
  or economy/security flows. Enforces GameDomainGate, useGameAccountStore,
  domain invalidation, CI JS bundle budgets, and server-authoritative verification.
---

# Pokeori Architecture, State & Performance

Preserve Pokeori's fast client navigation, lean route bundles, and server-authoritative
game integrity. Prefer extending existing patterns over introducing parallel state
managers or ad-hoc fetches.

Canonical references: `docs/architecture/state-management.md`,
`docs/architecture/tech-stack.md`, `docs/development/performance-runbook.md`, and
`docs/features/economy-integrity.md`.

## Runtime Stack

- **Runtime & Framework**: Bun (`>=1.5`), Next.js 16 App Router (`--turbopack`), React 19.
- **Data & Cache**: Payload CMS 3 + MongoDB 8 (`src/collections/`), Redis via `ioredis` for short-lived activity sessions, locks, and rate limits.
- **Client State**: Zustand (`useGameAccountStore`, `story-state-store`, `inventory-store`) + scoped sync via `/api/game/sync?domains=...`.
- **Tooling**: Biome (`bun run lint`, `bun run format`), Bun typecheck (`bun run typecheck`), Bun tests (`bun test`), Playwright performance & CSP suite.

## Client Account Store & Domain Sync

1. **Server-seeded shell**: `src/app/(frontend)/game/layout.tsx` seeds `GameShell` with `initialCoreData`, `initialTakeover`, and `accountId` so navigation chrome renders immediately.
2. **Non-blocking route gates**: Every main tab uses `GameDomainGate` (`src/components/game/shared/GameDomainGate.tsx`) backed by `useGameAccountStore` (`src/app/(frontend)/store/game-account-store.ts`) and `GAME_DATA_SCOPE_KEYS` (`src/utilities/game-data-scopes.ts`).
   - Cached scopes render on frame 1 (0 ms wait) and reconcile dirty/stale domains in the background.
   - First-visit scopes render `GamePageSkeleton` and fetch only the missing domains.
   - Do **not** introduce route-local full-account fetches or recreate the retired `GameRouteDataBoundary`.
3. **Intent prefetching & tiered Pokémon payloads**:
   - Wire `prefetchRouteIntent(href)` on hover/focus for navigation links between tabs.
   - Respect tiered Pokémon projections (`channeling` | `explore` | `full`) in `src/utilities/game-data-scopes.ts`.
4. **Domain invalidation discipline (critical bug prevention)**:
   - Whenever a server action grants rewards, consumes items/eggs/Pokémon, completes a task, records a battle/game/research result, or modifies Box/inventory/TCG state, ensure the client invalidates **every** affected domain (including consumed criteria/requirements such as `inventory`, `ordinaryEggCount`, `pokemon`, `completedTasks`, `pokedex`, `tcg`, `sketchedMoves`).
   - Check `deriveInvalidatedDomainsFromRewardSummary` and `storyState` delta-sync gating whenever adding a new reward type, criterion type, or task consumption path.

## Bundle Boundaries & CI Performance Budgets

CI enforces per-route compressed JS limits in `e2e/production-js-budgets.json` via
`.github/workflows/performance.yml` (`scripts/ci/performance.sh`):

- **Never import large static registries** (full Pokémon species/forms, moves, TCG sets, or full Explore entry trees) directly into `'use client'` modules.
- Resolve heavy lookups on the server, pass minimal props, use compact generated manifests (`explore-lookups.json`, `item-sprite-index.json`, compact manifests), or lazy-load modal/feature chunks with `next/dynamic`.
- Virtualize large grids and lists with `react-window` (Box, Pokédex, CardDex, MoveDex, AbilityDex).
- Keep `src/utilities/` helpers side-effect free and cleanly split between client-safe utilities and `'server-only'` modules.

## Server Authority, Integrity & Fragile Systems

- **Never trust client outcomes**: Compute rewards, drops, currencies, XP, and eligibility on the server.
- **Mutating action protection**: Preserve rate limits, action locks, and idempotency keys from `src/utilities/game-integrity.ts` and `EconomyActionReceipts`. Make item/egg/currency consumption and reward grants transactional where possible.
- **Redis session lifecycle**:
  - Research encounters use `research:${user.id}`; fishing uses `fishing:${user.id}`; location catches use `encounter:${user.id}`.
  - Always clear stale Redis session keys on timeout, cancel, error, or Try Again so the next attempt is never blocked as already active.
- **Deterministic server-verified mini-games**:
  - Grid Adventures, Web Routing, Survival V4, Pinball, Rumble, Auto Chess V2, Tower Defence, Maze Chase, Magnemite Circuit, and 360 Investigation freeze their authored rules/seed at session start and replay/verify client transcripts on the server before settlement.
  - Never mutate frozen rules for in-flight sessions when tweaking balance; version rules cleanly so existing active runs still replay deterministically.
  - Match 3 normal mode with `settings.winScore` is score-completion based (keep `match3.tsx` and `completeResearchEncounter` aligned). Endless score validation lives in `src/utilities/research/endless-milestones.ts`.
- **Battle visual-state queue**:
  - `src/utilities/battle/engine/event-generator.ts` and `useBattleManager.ts` diff old and new battle state to drive animations. Never apply final active indices before faint/switch animations finish.

## Verification Checklist

1. Run `bun run typecheck` and `bun run lint`.
2. Run targeted unit tests for touched modules (`bun test <path>`).
3. Run `bun run perf:check` whenever changing routing, stores, sync, bundle imports, or mini-game/battle engines.
4. For bundle-sensitive changes on budgeted routes (`/game`, `/game/explore`, `/game/pokemon`, `/game/inventory`, `/game/artisan`, `/game/dex`, `/game/pokedex`, `/game/movedex`, `/game/abilitydex`, `/game/tcg`, `/game/games/run`), confirm no heavy server data modules leaked into client chunks.
