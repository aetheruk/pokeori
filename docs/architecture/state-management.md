# State Management

Patterns used for state management in Pokeori.

## Zustand (Client UI State)
Lightweight state for ephemeral UI state.

### Stores
| Store | Location | Purpose |
|-------|----------|---------|
| gameAccountStore | `src/app/(frontend)/store/game-account-store.ts` | Account-scoped normalized player domains, confirmed mutation receipts, Pokémon box cache, and session tab UI state |
| inventoryStore | `src/app/(frontend)/store/inventory-store.ts` | Item inventory mirror for legacy item-dialog consumers |
| storyStateStore | `src/app/(frontend)/store/story-state-store.ts` | Saffron blackout takeover chrome mirror |

## React Context (Global State)
Shared state accessed by many components.

### Contexts
| Context | Location | Purpose |
|---------|----------|---------|
| UserContext | `src/context/UserContext.tsx` | Unified account-store provider in `GameShell` for the 6 main tabs; scoped SWR provider for sub-routes |
| AudioContext | `src/context/AudioContext.tsx` | Split into memoized `useAudioActions` and playback state (`useAudio`) |

## Server State (Payload CMS)
Backend data managed via Payload CMS:

- **Users & Domains**: Fetched via `/api/game/sync?domains=...` (normalized delta reads) and `/api/game/sync?scope=...` (scoped sub-routes)
- **Pokemon Box**: Fetched via `/api/game/box` and cached per account/box in `gameAccountStore`
- **Game Data**: Static data imported from `src/data/` modules

## State Sync
- `GameShell` mounts a single unified `UserProvider` backed by `gameAccountStore`, seeded from `GameLayout`'s authenticated read on cold boot
- The six main navigational tabs (`/game`, `/game/inventory`, `/game/explore`, `/game/pokemon`, `/game/artisan`, `/game/dex`) use non-blocking `GameDomainGate` shells that render immediately when required domains are already in memory and fetch only missing or dirty domains via `/api/game/sync?domains=...`
- Mutations mark affected domains dirty (rather than invalidating unrelated cached scopes) and apply confirmed receipts directly before background reconciliation
- Failed syncs retain the latest usable snapshot; only independently confirmed authentication loss redirects to `/auth`
- `GameAccountCache` resets `gameAccountStore`, `inventoryStore`, and SWR cache whenever the signed-in account changes
- Payload CMS handles authentication through an HTTP-only cookie, while the persistent game shell refreshes active sessions before token expiry
