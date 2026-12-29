# AGENTS.md

Guidance for AI agents working in this repository (Codex and Antigravity).

## Workspace Skills

Detailed procedures live in `.codex/skills/` (also discovered by Antigravity via `.agents/skills.json`):

- **`pokeori-ui-ux`**: Live design tokens, shared UI components, mobile-first PWA ergonomics, and sprite-first conventions.
- **`pokeori-architecture`**: `useGameAccountStore`, `GameDomainGate`, domain invalidation, bundle boundaries, CI JS budgets, and server-authoritative game verification.
- **`pokeori-content-and-docs`**: `src/data/**` authoring, `requirements` vs `criteria`, `journey-journal.ts`, and anti-bloat doc hygiene.
- **`release-versioning`**: Semantic version increments in `package.json` and `/api/app-version` PWA checks.
- **`deploy-pokeori`**: Coolify builds from `main`, health checks, and rollback procedures.

## Project Shape

This is a Bun + Next.js 16 App Router + Payload CMS 3 + MongoDB + Redis game app.

Important paths:

- `src/app/(frontend)/game`: player-facing game UI and server actions.
- `src/app/(frontend)/store`: client Zustand stores (`game-account-store.ts`, `story-state-store.ts`, `inventory-store.ts`).
- `src/app/(frontend)/game/battles`: battle UI, PvE/PvP actions, powers, and battle helpers.
- `src/app/(frontend)/game/research/encounter`: client mini-game implementations.
- `src/app/(frontend)/game/research/games`: server actions for mini-games with custom session logic.
- `src/components/game/shared` & `src/components/game/dex`: shared headers, route gates, panels, sprites, modals, and collection shells.
- `src/data`: authored static game data for tasks, locations, battles, shops, voyages, expeditions, games, Pokemon, items, moves, and rewards.
- `src/utilities`: shared mechanics, requirements, battle engine, rewards, data scopes, Redis helpers, and integrity validation.
- `docs/design/design-system.md`: live UI tokens, typography, and component reuse hierarchy.
- `docs/architecture/`: state management, tech stack, database schema, and folder structure.
- `docs/current-game-state.md`: canonical current progression map, active frontiers, and known gates.
- `docs/game-data/battle-mechanics-inventory.md`: canonical abilities, moves, TMs, HMs, and battle powers inventory.
- `tests`: Bun tests for data integrity, game mechanics, performance regressions, validation, and server helpers.

## Working Rules

- Prefer existing patterns over new architecture. Check relevant `src/data/**`, `src/components/game/shared/**`, and existing feature implementations before adding new behavior.
- Use `rg` for search and `rg --files` for file discovery.
- Do not revert unrelated user changes. The worktree may already contain edits.
- Keep generated data and large source-data churn out of unrelated fixes.
- For UI fixes, check both the client component and the server action / store invalidation state that backs it.
- Follow the live visual system in `docs/design/design-system.md` (clean light neutral surfaces, charcoal primary actions, teal accents/borders, `Nunito Sans`). Pokeori has **no user dark/night theme** (`game-night-*` tokens are dark gameplay/overlay stages only) and does not use "field journal" styling.

## Common Commands

```bash
bun run typecheck
bun run lint
bun test
bun run validate:data
bun run perf:check
bun run generate:explore
bun run dev
```

Use targeted tests when possible, then run `typecheck` and `lint` for cross-file TypeScript/UI changes, `validate:data` after game-data edits, and `perf:check` after state, routing, bundle, or engine changes.

## Release Versioning

- Every production update must increment the semantic version in `package.json` before its PR is opened or deployed. Use a patch increment unless the change warrants a minor or major release.
- Treat the package version as the client release identifier. Do not ship a change without changing it, including hotfixes and content-only releases.
- Confirm the PWA update check can read the deployed version from `/api/app-version`; an open client must reload when it detects a newer version.

## Deployment

- Coolify builds the root `Dockerfile` from the protected `main` branch and deploys it on the Hetzner `pokeori-server` after merge.
- Run validation before merging. A local production/package build, registry publish, and manual deploy webhook are not release steps.
- Preserve Docker layer, Bun download, and Next compiler caches on the Coolify host; do not prune them before routine deployments.
- Keep Dockerfile syntax compatible with Coolify's secret environment mounts (1.10+; the file tracks stable `:1`). Configure the stable `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` for both build and runtime in Coolify.
- Follow `docs/development/deployment.md` for settings, health checks, and rollback. A merge to `main` is the production trigger; do not merge solely to test deployment configuration.

## Runtime & Architecture Patterns

- **Client account store**: `GameLayout` seeds core shell state on the server; main tabs use `GameDomainGate` + `useGameAccountStore` + `/api/game/sync?domains=...` scoped via `GAME_DATA_SCOPE_KEYS` (`src/utilities/game-data-scopes.ts`). Never add route-local full-account fetches or import heavy `src/data/**` registries directly into `'use client'` bundles.
- **Domain invalidation**: Whenever rewards are granted or items/eggs/Pokémon are consumed, ensure `deriveInvalidatedDomainsFromRewardSummary` and task/action handlers mark every affected domain dirty so Explore/Inventory/Box stay in sync.
- **CI JS budgets**: Route script budgets live in `e2e/production-js-budgets.json` and are enforced by `.github/workflows/performance.yml`.
- **Redis session keys**: Research encounters use `research:${user.id}` (`src/app/(frontend)/game/research/actions.ts`), fishing uses `fishing:${user.id}`, and location catches use `encounter:${user.id}`. Clear stale session keys on timeout, cancel, or Try Again.
- **Server authority & integrity**: Preserve rate limits, idempotency keys, and action locks from `src/utilities/game-integrity.ts` and `EconomyActionReceipts`. Arcade/grid/puzzle mini-games freeze their rules/seed at start and verify transcripts on the server before settlement.
- **Battle visual queue**: Battle state renders through `src/utilities/battle/engine/useBattleManager.ts` and diffs old/new state in `src/utilities/battle/engine/event-generator.ts`. Never apply final active indices before faint/switch animations finish.

## Fragile Systems

- Match 3 normal mode is score-completion based (`match3.tsx` + `completeResearchEncounter` with `settings.winScore`).
- Endless mini-game score validation lives in `src/utilities/research/endless-milestones.ts`.
- Requirements and criteria have different meanings (`requirements` = visibility/unlock, `criteria` = entry/completion/cost). Check `src/utilities/requirements/index.ts` and `tests/requirements-semantics.test.ts` before changing unlock logic.

## Data Authoring Notes

- Static entries live in per-area files under `src/data/<system>/entries`.
- Use existing trainer, Pokémon, item, or local sprites for story task cards and dialogue; do not substitute generic Lucide glyphs.
- Keep numbered route activities under their associated town or existing Explore area with the route name on the activity cards; do not add a separate Explore area per route.
- Imported but empty future area files are normal.
- Use `hide` and `overrides` to replace older Explore entries.
- After adding or changing Explore data, run `bun run generate:explore` and `bun run validate:data`.

## Documentation Expectations

- **Edit canonical docs in place — never prepend or append raw version-stamped release blurbs** to `docs/current-game-state.md` or `docs/game-data/battle-mechanics-inventory.md`. Update the relevant section directly so each doc stays concise and reflects current truth.
- When adding, moving, or rewriting a major main-story beat, check `src/data/journal/journey-journal.ts` in the same change. Add or revise a short, spoiler-safe first-person note using an existing one-time story task ID in authored story order (not dailies or side quests), and run `bun test tests/explore-journal.test.tsx`.
- Update `docs/current-game-state.md` in place when progression, unlocks, gates, route handoffs, or core player capabilities change. Put deep system rules in `docs/features/` and link to them.
- Update `docs/game-data/battle-mechanics-inventory.md` in place when changing Pokémon abilities, moves, TMs/HMs, battle powers, or unlock/reward locations.
- Update `docs/design/design-system.md` when shared tokens or UI primitives change, `docs/architecture/` when runtime architecture changes, and `docs/development/testing.md` when validation commands change.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
