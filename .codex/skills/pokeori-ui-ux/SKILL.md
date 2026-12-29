---
name: pokeori-ui-ux
description: >-
  Use this skill when designing, building, or restyling any Pokeori player-facing
  screen, modal, drawer, navigation control, card, HUD, or mini-game interface.
  Enforces Pokeori's live visual language, design tokens, shared component library,
  mobile-first PWA ergonomics, and sprite-first presentation.
---

# Pokeori UI/UX & Component System

Build interfaces that feel cohesive with Pokeori's live game UI: crisp light neutral
surfaces, deep charcoal primary controls, restrained teal accents, `Nunito Sans`
typography, and sprite-first game presentation. Do not invent ad-hoc color palettes,
experimental font pairings, "field journal / parchment" metaphors, or dark/night
mode toggles.

Canonical reference: `docs/design/design-system.md` and `src/styles/globals.css`.

## Visual Language & Tokens

Always use the semantic CSS variables defined in `src/styles/globals.css` rather than
hardcoded hex values or arbitrary Tailwind colors:

- **Light neutral surfaces (routine UI)**:
  - Canvas: `bg-game-canvas` (`#f5f5f5`)
  - Card / panel surface: `bg-game-surface` (`#f9f9f9`)
  - Raised surface / popover: `bg-game-surface-raised` (`#fcfcfc`)
- **Typography & primary controls**:
  - Ink / primary text: `text-game-ink` (`#293532`)
  - Muted / secondary text: `text-game-muted` (`#6b6f6d`)
  - Primary solid actions: `bg-game-charcoal` (`#293532`) / `hover:bg-game-charcoal-strong` (`#1d2522`) with `text-game-cream` (`#f9f9f9`)
  - Font: `Nunito Sans` (`font-sans`, with `font-display` mapped to the same family). Keep labels clean and readable (`font-semibold`), not bold uppercase italic.
- **Teal accent & borders**:
  - Brand accent: `game-teal` (`#287f7a`) / `game-teal-strong` (`#1d625e`)
  - Borders: `border-game-border` (`rgb(40 127 122 / 0.18)`), `border-game-border-strong` (`rgb(40 127 122 / 0.32)`), `border-game-card-border`
- **Legacy token aliases (do not misread)**:
  - In `src/styles/globals.css`, `--game-moss` aliases `--game-charcoal`, and `--game-clay`, `--game-ochre`, and `--game-battle-orange` alias teal (`#328982` / `#287f7a`). Existing components use `bg-game-moss` / `text-game-moss-strong` for charcoal and `game-teal` for accents. Follow existing semantic tokens rather than inventing new raw hex codes.
- **Semantic gameplay accents**:
  - `game-stance-blue` (stance/tech), `game-research` (research/nature), `game-health` (HP/recovery), `game-danger` (`#9a4337`, destructive/error).
- **Dark stage surfaces (`game-night-*`) — NOT a user theme**:
  - `src/app/(frontend)/layout.tsx` locks `ThemeProvider` to `defaultTheme="light" enableSystem={false}`. Pokeori has **no user-facing dark/night mode**.
  - Reserve `bg-game-night-canvas`, `bg-game-night-surface`, `text-game-night-ink`, and `text-game-night-muted` strictly for high-contrast gameplay/overlay stages (battles, mini-game arenas, VS screens, scratch cards, drawer backdrops, Saffron blackout takeover).

## Shared Component Reuse Hierarchy

Before creating a new UI component, check and reuse the shared primitives:

1. **Page shells & chrome**:
   - `GameShell` (`src/components/game/game-shell.tsx`) for root navigation rail / mobile tab bar.
   - `PremiumHeader` (`src/components/game/shared/PremiumHeader.tsx`) for compact app-bar headers.
   - `DexPageShell` (`src/components/game/dex/dex-page-shell.tsx`) for Pokédex, CardDex, MoveDex, AbilityDex, and collection sub-routes.
   - `SecondaryControlBar` (`src/components/game/shared/SecondaryControlBar.tsx`) and `StickyFooter` (`src/components/game/shared/StickyFooter.tsx`) for filter bars and sticky bottom actions.
2. **Controls & inputs**:
   - `AppButton` / `Button` (`src/components/ui/button.tsx`) — default charcoal primary, `outline`, `secondary`, `ghost`, `destructive`.
   - `PremiumSearch` (`src/components/game/shared/PremiumSearch.tsx`) and `PremiumSelect` (`src/components/game/shared/PremiumSelect.tsx`).
   - Radix primitives in `src/components/ui/` (`tabs`, `select`, `input`, `switch`, `dialog`, `alert-dialog`).
3. **Overlays & sheets**:
   - `ResponsivePanel` (`src/components/ui/responsive-panel.tsx`) — bottom drawer on touch/mobile, clean dialog/inspector on desktop.
   - `GameInfoModal` (`src/components/game/shared/GameInfoModal.tsx`) for activity/encounter previews.
   - `RewardResultOverlay` (`src/components/game/shared/RewardResultOverlay.tsx`) for reward settlement.
   - **Never nest drawers inside drawers.** Use in-panel step views or a separate confirmation alert dialog when needed.
4. **Loading, empty, error & sync states**:
   - `GameDomainGate` (`src/components/game/shared/GameDomainGate.tsx`) + `GamePageSkeleton` for main tab route loading.
   - `GamePanelState` (`src/components/game/shared/GamePanelState.tsx`) for `loading`, `empty`, and `error` states inside panels and tabs.
   - `GameLoadingState` (`src/components/game/shared/GameLoadingState.tsx`) for full-viewport/activity loading (consistent dancing Ditto artwork).
   - `GameSyncNotice` (`src/components/game/shared/GameSyncNotice.tsx`) for background sync banners.
5. **Sprite-first game entities**:
   - Always represent Pokémon, items, currencies, trainers, and story tasks with authentic sprites: `PokemonRaritySprite`, `StaticPokemonRaritySprite`, `GridPokemonSprite`, `ItemSprite`, `CurrencySprite`, `TaskIconDisplay`, `PokemonRarityEggSprite`, `RumbleFigureSprite`, `AlphaIcon`.
   - Do not substitute generic Lucide icons for Pokémon, items, or story characters. Reserve Lucide for routine UI chrome (arrows, close buttons, search, filters, chevrons).

## Mobile-First PWA & Layout Rules

- **Touch targets**: Minimum `40px` (`size-10` / `h-10`), `44px` (`h-11`) preferred for primary buttons and list actions.
- **Responsive split**:
  - Collection & management routes (Box, Inventory, Dexes, Artisan, Trainer) use `game-desktop-workspace` to expand cleanly on `lg`/`xl` desktop while staying single-column and zero-overflow at `360px–390px`.
  - Focused play routes (Battles, Catches, Field Research, Mini-Games) stay framed in a bounded play viewport (`h-dvh`) so controls remain reachable without page scroll.
- **PWA & iOS ergonomics**:
  - Respect safe-area insets and `PwaEdgeNavigationGuard`.
  - Preserve `[data-haptic-overlay]` touch-action and disabled pointer-events behavior (`src/styles/globals.css`).
- **Accessibility & motion**:
  - Provide visible `focus-visible` rings (`game-focus-ring` or button defaults), keyboard-activatable rows/disclosures, `role="status"` / `role="alert"` on state panels, and `motion-reduce:` fallbacks for animations.
- **Check both ends of UI fixes**: Always verify both the client component and the server action / store state that backs it.

## Verification Checklist

1. Confirm no hardcoded ad-hoc palettes or generic icon stand-ins for game entities were introduced.
2. Check mobile (`390px`) and desktop (`1280px`) layout behavior, touch targets, and overflow.
3. Run `bun run typecheck`, `bun run lint`, and targeted component/UI tests.
