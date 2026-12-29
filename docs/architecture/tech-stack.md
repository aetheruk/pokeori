# Technology Stack

Current runtime, framework, UI, data, and quality tooling used by Pokeori.

## Core Runtime & Framework
| Package | Role |
| --- | --- |
| **Bun (`>=1.5`)** | JavaScript runtime, package manager, test runner, and standalone/AOT builds |
| **Next.js 16 (`--turbopack`)** | App Router, Server Components, Server Actions, standalone production server |
| **React 19** | UI rendering, Suspense boundaries, transitions |
| **TypeScript** | End-to-end strict typing (`bun run typecheck`) |

## Backend, Persistence & Integrity
| Package | Role |
| --- | --- |
| **Payload CMS 3** (`@payloadcms/next`, `@payloadcms/db-mongodb`) | Collections, authentication, admin panel, and MongoDB ORM |
| **MongoDB 8** | Primary persistent database (replica set for transactional economy writes) |
| **Redis (`ioredis`)** | Active encounter/battle/mini-game sessions, rate limits, action locks |
| **Zod 4** | Runtime validation for actions, data schemas, and replay transcripts |
| **Resend** (`@payloadcms/email-resend`) | Transactional email |
| **web-push** | PWA push notifications |

## UI, Styling & Interaction
| Package | Role |
| --- | --- |
| **Tailwind CSS 4** (`@tailwindcss/postcss`, `tw-animate-css`) | Utility styling and CSS custom-property design tokens (`src/styles/globals.css`) |
| **Radix UI** & **`vaul`** | Accessible dialogs, drawers (`ResponsivePanel`), tabs, selects, dropdowns, popovers |
| **Nunito Sans** (`next/font/google`) | Primary UI & display typeface (`src/app/fonts.ts`) |
| **Lucide React** | Routine UI chrome icons (never a substitute for game sprites) |
| **Framer Motion / `motion`** | Selected transitions and gameplay animations (respecting reduced motion) |
| **`react-window`** | List/grid virtualization for Box, Pokédex, CardDex, MoveDex, and AbilityDex |
| **`@dnd-kit/*`** | Drag-and-drop team & Box management |
| **`matter-js`** | Physics helpers for applicable mini-games |
| **`@haptics/react`** & **`use-sound`** | Mobile haptics and game audio |
| **`sonner`** | Toast notifications |
| **`next-themes`** | Installed as a dependency for `sonner`/`ThemeProvider`, **fixed to `light` mode** (`enableSystem={false}` — Pokeori has no dark/night theme) |

## Client State & Data Fetching
| Package | Role |
| --- | --- |
| **Zustand 5** | Normalized client account store (`useGameAccountStore`), story state, inventory UI state |
| **`/api/game/sync`** | Scoped domain delta synchronization backed by `GAME_DATA_SCOPE_KEYS` |
| **SWR** | Legacy/targeted client queries where needed (main navigation routes use `GameDomainGate` + `useGameAccountStore`) |

## Quality, Performance & Deployment
| Tool | Role |
| --- | --- |
| **Biome 2** | Linting and formatting (`bun run lint`, `bun run format`) |
| **Bun Test** | Unit, data integrity (`validate:data`), and regression suites (`perf:check`) |
| **Playwright** | E2E, CSP, mobile soak, and per-route compressed JS budget checks (`e2e/production-js-budgets.json`) |
| **Docker + Coolify** | Automated production builds from `main` to Hetzner `pokeori-server` |
