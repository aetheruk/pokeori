# Database Schema

Payload CMS collections stored in MongoDB (`src/collections/`).

## Core Collections

| Collection File | Slug / Role |
| --- | --- |
| `Users.ts` | Auth accounts, trainer profile (name, icon, banner, title, `kidMode`), skill XP/levels (`catching`, `battling`, `researching`, `artisan`), PvP Elo rating, currencies, friends, rival, dailies, story state, and Bank of M.O.M. savings. |
| `Pokemon.ts` | Owned Pokémon instances: owner, `speciesId`, `formId`, level, XP, stats, IVs, EVs, nature, ability, held item, rarity flags (`shiny`, `isShadow`, `isRadiant`, `isAlpha`), `namedPokemonId`, `nameLocked`, `releaseLocked`, size, ball, background, markings, fusion links, box placement, `onBattleTeam`, `isCompanion`. |
| `UserState.ts` | Normalized per-user progression & collection tables: `user-inventory-items`, `user-pokedex-entries`, `user-task-progress`, `user-activity-stats`, `user-shop-purchases`, and related domain records. |
| `UserTCG.ts` | Owned TCG cards (`user-tcg-cards`) and saved TCG decks. |
| `ExpeditionRuns.ts` | Active and completed multi-step expedition / voyage runs. |
| `EconomyActionReceipts.ts` | Server-side idempotency receipts preventing double-claims and duplicate purchases/grants. |
| `GameEvents.ts` | Server-side event/audit records and leaderboard/high-score logs. |
| `PushSubscriptions.ts` | Web Push subscription endpoints per user for PWA notifications. |

## Relationships & Access Pattern

- **User (1) → many** `Pokemon`, `UserState` domain records, `UserTCG` records, `ExpeditionRuns`, `EconomyActionReceipts`, and `PushSubscriptions`.
- Client reads are served via scoped domain projections through `/api/game/sync?domains=...` (`src/utilities/game-data-scopes.ts`) rather than fetching every collection on every page load.
- Economy and consumption mutations combine MongoDB transactions (replica set), `EconomyActionReceipts`, and Redis action locks (`src/utilities/game-integrity.ts`).
