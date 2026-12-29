# State Management & Sync Architecture

Pokeori splits state cleanly across server-seeded shell data, a normalized client
account store, domain-scoped delta sync, and server-side Redis activity sessions.

---

## 1. Server-Seeded Shell (`GameLayout` -> `GameShell`)

- `src/app/(frontend)/game/layout.tsx` loads the authenticated user's lightweight
  core context (`accountId`, `initialCoreData`, `initialTakeover`, `samplePerformance`)
  on the server via `getGameRequestContext()` and `buildCoreGameDataForUser()`.
- `GameShell` hydrates navigation chrome (wallet, avatar, takeover state) immediately
  without waiting on full collection fetches.

## 2. Normalized Client Account Store (`useGameAccountStore`)

Location: `src/app/(frontend)/store/game-account-store.ts`

- Holds the authenticated player's normalized domains (`storyState`, `inventory`,
  `pokedex`, `tcg`, `abilityDex`, `sketchedMoves`, `completedTasks`, `battleResults`,
  `locationEncounterResults`, `gameResults`, `fieldResearchResults`, `expeditionResults`,
  `shopPurchases`, `pokemon`, `ordinaryEggCount`, `activeExpedition`, `rivalTrainer`,
  `weather`).
- Tracks per-domain freshness (`domainMeta`) and loaded Pokémon payload tier
  (`channeling` | `explore` | `full`).
- Exposes `ensureDomains()`, `prefetchRouteIntent()`, and `prefetchPokemonBox()` so
  switching tabs is instant once a domain is cached.

Supporting focused Zustand stores in `src/app/(frontend)/store/`:
- `story-state-store.ts`: story progression/takeover UI flags gated by delta sync.
- `inventory-store.ts`: local UI filter/pocket preferences.

## 3. Non-Blocking Route Gates (`GameDomainGate`)

Location: `src/components/game/shared/GameDomainGate.tsx`
Scope definitions: `src/utilities/game-data-scopes.ts`

- Every main tab (`/game`, `/game/explore`, `/game/pokemon`, `/game/inventory`,
  `/game/artisan`, `/game/dex`, `/game/pokedex`, `/game/movedex`, `/game/abilitydex`,
  `/game/tcg`, `/game/spirit-channeling`, `/game/shops/*`) wraps its view in
  `GameDomainGate`.
- **Cache hit**: If every domain in `GAME_DATA_SCOPE_KEYS[scope]` is already loaded,
  children render on frame 1 (0 ms wait) while dirty or stale domains reconcile in
  the background.
- **Cold visit**: Displays the matching `GamePageSkeleton` and fetches only the
  missing domains via `/api/game/sync?domains=...`.
- `GameSyncNotice` surfaces non-blocking background sync/error status.

## 4. Domain Invalidation After Mutations

- After mutating server actions (task completion, reward claims, shop purchases,
  crafting, battle/research settlement, Box/egg changes), the client marks affected
  domains dirty using `deriveInvalidatedDomainsFromRewardSummary` and action-specific
  invalidation hooks.
- Any consumed requirement/criterion (such as consumed items, eggs, or Pokémon) must
  invalidate its backing domain (`inventory`, `ordinaryEggCount`, `pokemon`,
  `completedTasks`) so availability and Explore cards update immediately.

## 5. Server-Side Ephemeral State (Redis)

Active gameplay sessions live in Redis via `ioredis` so retries, reloads, and
anti-cheat checks are server-authoritative:

| Key Pattern | Purpose |
| --- | --- |
| `research:${user.id}` | Active Field Research / mini-game session & frozen rules |
| `fishing:${user.id}` | Active fishing cast session & timers |
| `encounter:${user.id}` | Active location catch encounter |
| Battle session keys | Active PvE/PvP battle state |
| Integrity lock / rate-limit keys | `src/utilities/game-integrity.ts` action locks & rate limits |

Always clear expired or cancelled Redis session keys (e.g., on timeout or Try Again)
so subsequent attempts are never blocked as already active.
