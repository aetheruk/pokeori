# Code Standards

Coding conventions for Pokeori.

## TypeScript
- Strict mode is enabled; keep `bun run typecheck` clean.
- Avoid `any` — use explicit interfaces, discriminated unions, and Zod schemas.
- Prefer type guards over unsafe casts.
- Export shared domain types near their source of truth.

## React & Next.js App Router
- Use functional components and hooks; default to Server Components and add `'use client'` only where client interactivity is needed.
- Keep large static registries (`src/data/**`) out of `'use client'` bundles; pass minimal resolved props or use compact manifests / server actions.
- Split oversized components into focused modules.
- Virtualize large collections and grids with `react-window`.

## UI & Shared Components
- Follow [`docs/design/design-system.md`](../design/design-system.md) and the `pokeori-ui-ux` skill.
- Use `Button` / `AppButton` from `src/components/ui/button.tsx` (`default` charcoal primary, `outline`, `secondary`, `ghost`, `destructive`) with its standard clean `font-semibold` styling and `>= 40px` touch sizing.
- Use the live semantic tokens in `src/styles/globals.css` (`bg-game-canvas`, `bg-game-surface`, `text-game-ink`, `bg-game-charcoal`, `game-teal`, `border-game-border`). Do not invent ad-hoc hex palettes or style light screens for a non-existent dark/night theme.
- Reuse shared primitives (`PremiumHeader`, `DexPageShell`, `ResponsivePanel`, `SecondaryControlBar`, `PremiumSearch`, `PremiumSelect`, `GamePanelState`, `GameLoadingState`, `TaskIconDisplay`, `ItemSprite`, `PokemonRaritySprite`).

## Naming Conventions
- **Files**: kebab-case (`pokemon-selection-list.tsx`)
- **Components**: PascalCase (`PokemonSelectionList`)
- **Functions**: camelCase (`fetchPokemonData`)
- **Constants**: UPPER_SNAKE_CASE (`MAX_POKEMON_LIMIT`)

## Formatting & Linting
- Formatting and linting are enforced by **Biome** (`bun run lint`, `bun run format`).
- 2-space indentation, single quotes, trailing commas.

## Error Handling & Integrity
- Never swallow errors silently; log server errors with context.
- Show clear, accessible user-facing toasts or `GamePanelState` errors for recoverable failures.
- Protect mutating server actions with rate limits, idempotency keys, and action locks (`src/utilities/game-integrity.ts`).
- Return proper HTTP status codes in API routes.
