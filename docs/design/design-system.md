# Pokeori Design System

Canonical UI/UX specification reflecting Pokeori's live visual system.
Source of truth for tokens: `src/styles/globals.css`, `src/app/fonts.ts`, and `src/components/ui/button.tsx`.

---

## Visual Direction

Pokeori uses a clean, modern, mobile-first game interface:
- **Light neutral workspace chrome**: Off-white canvas (`#f5f5f5`), crisp card surfaces (`#f9f9f9`), and subtle raised surfaces (`#fcfcfc`) that let colorful Pokémon sprites, item art, and region artwork take focus.
- **Charcoal & teal hierarchy**: Deep slate charcoal (`#293532`) for primary ink and primary action buttons; restrained teal (`#287f7a` / `#1d625e`) for accents and subtle borders.
- **Single readable sans typeface**: `Nunito Sans` (`src/app/fonts.ts`) for both UI copy and headings (`--font-display: var(--font-sans)`).
- **Sprite-first presentation**: Pokémon, items, currencies, trainers, and story beats are represented with authentic game sprites rather than generic vector icons.
- **Single light theme (no dark/night theme)**: `src/app/(frontend)/layout.tsx` fixes `ThemeProvider` to `defaultTheme="light" enableSystem={false}`. Dark `game-night-*` tokens are reserved strictly for high-contrast gameplay stages and overlays.

---

## Color Tokens (`src/styles/globals.css`)

### Routine Light Surfaces & Text
| Token | Utility | Value | Role |
| --- | --- | --- | --- |
| `--game-canvas` | `bg-game-canvas` | `#f5f5f5` | Page backdrop |
| `--game-surface` | `bg-game-surface` | `#f9f9f9` | Cards, panels, control bars |
| `--game-surface-raised` | `bg-game-surface-raised` | `#fcfcfc` | Popovers, elevated interactive rows |
| `--game-ink` | `text-game-ink` | `#293532` | Primary copy & headings |
| `--game-muted` | `text-game-muted` | `#6b6f6d` | Secondary labels & metadata |
| `--game-cream` | `text-game-cream` | `#f9f9f9` | Fixed light text on solid charcoal/teal/danger controls |

### Primary Actions, Teal Accents & Borders
| Token | Utility | Value | Role |
| --- | --- | --- | --- |
| `--game-charcoal` | `bg-game-charcoal` | `#293532` | Primary buttons & strong chrome |
| `--game-charcoal-strong` | `bg-game-charcoal-strong` | `#1d2522` | Primary button hover/active |
| `--game-teal` | `bg-game-teal` / `text-game-teal` | `#287f7a` | Primary brand accent |
| `--game-teal-strong` | `text-game-teal-strong` | `#1d625e` | High-contrast teal text/hover |
| `--game-border` | `border-game-border` | `rgb(40 127 122 / 0.18)` | Standard subtle dividers |
| `--game-border-strong` | `border-game-border-strong` | `rgb(40 127 122 / 0.32)` | Interactive input & outline borders |
| `--game-card-border` | `border-game-card-border` | 28% ink mix | Distinct card outlines |

> **Legacy token aliases in `globals.css`**: Older components reference `--game-moss` (aliased to `--game-charcoal`) and `--game-clay`, `--game-ochre`, and `--game-battle-orange` (aliased to teal `#328982` / `#287f7a`). Prefer the semantic names above in new code, and never reintroduce raw terracotta/olive/yellow hex overrides.

### Semantic Gameplay Accents
| Token | Value | Role |
| --- | --- | --- |
| `--game-stance-blue` / `-strong` | `#5d83ae` / `#345f8d` | Battle stance / tech indicators |
| `--game-research` / `-strong` | `#6f8d5c` / `#4d6d43` | Field research / nature progress |
| `--game-health` / `-strong` | `#6f9b63` / `#4d7445` | HP bars and healing feedback |
| `--game-danger` | `#9a4337` | Destructive actions, errors, warnings |

### Dark Gameplay & Overlay Surfaces (Stage-Only)
| Token | Value | Role |
| --- | --- | --- |
| `--game-night-canvas` | `#172733` | Battle/mini-game full-viewport stages |
| `--game-night-surface` | `#22353d` | HUD panels inside dark gameplay stages |
| `--game-night-border` | `rgb(247 236 214 / 0.16)` | Subtle borders on dark stages |
| `--game-night-ink` | `#f9f9f9` | Primary text on dark stages |
| `--game-night-muted` | `#b8bbb5` | Secondary text on dark stages |

Use `game-night-*` only for focused play arenas (battles, mini-games, VS screens, scratch cards, drawer backdrops, Saffron blackout takeover).

---

## Typography & Controls

- **Font**: `Nunito Sans` loaded via `next/font/google` (`--font-sans`), monospace fallback (`--font-mono`) for technical values.
- **Buttons (`src/components/ui/button.tsx`, exported as `Button` and `AppButton`)**:
  - `text-sm font-semibold` (normal case, non-italic), `rounded-md`, `transition-colors duration-150`.
  - Default size `h-11` (`44px`), small `h-10` (`40px`), icon `size-10` (`40px`), large `h-12` (`48px`).
  - Variants: `default` (charcoal fill), `outline`, `secondary`, `ghost`, `destructive`, `link`.
- **Focus & Motion**:
  - Clear `focus-visible` rings on every interactive element (`game-focus-ring` or button defaults).
  - Honor `prefers-reduced-motion` (`motion-reduce:animate-none` / CSS media query).

---

## Shared Component Library

Reuse these primitives across all player-facing routes:

| Category | Components | Location |
| --- | --- | --- |
| Navigation & Page Chrome | `GameShell`, `PremiumHeader`, `DexPageShell`, `SecondaryControlBar`, `StickyFooter` | `src/components/game/`, `src/components/game/shared/`, `src/components/game/dex/` |
| Search & Filters | `PremiumSearch`, `PremiumSelect`, `DexFilterBar` | `src/components/game/shared/`, `src/components/game/dex/` |
| Modals & Sheets | `ResponsivePanel`, `GameInfoModal`, `RewardResultOverlay`, `ExploreDrawerHeader` | `src/components/ui/responsive-panel.tsx`, `src/components/game/shared/` |
| Loading & Status | `GameDomainGate`, `GamePageSkeleton`, `GamePanelState`, `GameLoadingState` (dancing Ditto), `GameSyncNotice` | `src/components/game/shared/` |
| Game Sprites & Visuals | `PokemonRaritySprite`, `StaticPokemonRaritySprite`, `GridPokemonSprite`, `ItemSprite`, `CurrencySprite`, `TaskIconDisplay`, `PokemonRarityEggSprite`, `RumbleFigureSprite`, `AlphaIcon` | `src/components/game/shared/`, `src/components/ui/` |

---

## Layout & PWA Ergonomics

1. **Mobile-first**: Every screen must fit `360px–390px` width without horizontal scrolling, with `>= 40px` touch targets and safe-area padding for installed iOS/Android PWAs.
2. **Desktop scaling (`lg` / `xl`)**:
   - Collection and management pages (Trainer, Box, Inventory, Artisan, Pokédex, CardDex, MoveDex, AbilityDex) expand inside `game-desktop-workspace` alongside the desktop navigation rail, placing filters inline above content.
   - Focused gameplay routes (Battles, Catches, Field Research, Mini-Games) remain framed in a bounded `h-dvh` play viewport so controls stay accessible without vertical page scroll.
3. **Overlay discipline**: Use `ResponsivePanel` (bottom drawer on mobile, dialog/sheet on desktop) and never stack nested drawers.
4. **iOS gestures & haptics**: Preserve `PwaEdgeNavigationGuard` and `[data-haptic-overlay]` CSS rules so scroll/zoom and disabled controls behave reliably on iOS Safari and installed PWAs.
