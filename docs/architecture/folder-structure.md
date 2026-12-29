# Folder Structure

High-level directory layout of the Pokeori repository.

```text
pokeori/
├── .agents/                    # Antigravity workspace config (skills.json -> .codex/skills)
├── .codex/skills/              # Shared repo-native AI skills (Codex + Antigravity)
├── .github/workflows/          # CI: build/deploy, native runtime smoke, performance & JS budgets
├── docs/                       # Canonical documentation
│   ├── architecture/           # Runtime, state management, database schema, tech stack
│   ├── archive/                # Historical release notes & retired logs
│   ├── audit/                  # Point-in-time QA, security, and authority audits
│   ├── contributors/           # Code standards & onboarding
│   ├── design/                 # Living design system (design-system.md) & feature specs
│   ├── development/            # Deployment, scripts, testing, performance runbook
│   ├── features/               # Deep per-system feature documentation
│   ├── game-data/              # Canonical inventories & data audits
│   └── current-game-state.md   # Canonical current progression map & active gates
├── e2e/                        # Playwright E2E, CSP, and production-js-budgets.json
├── public/                     # Static assets (backgrounds, maps, music, sfx, sprites, PWA)
├── scripts/                    # Data generators, migrations, CI & performance scripts
├── src/
│   ├── app/
│   │   ├── (frontend)/
│   │   │   ├── auth/           # Login / registration
│   │   │   ├── game/           # Player routes, battles, explore, research/games & encounters
│   │   │   └── store/          # Zustand stores (game-account-store, story-state, inventory)
│   │   ├── (payload)/          # Payload CMS admin & REST/GraphQL routes
│   │   ├── api/                # Custom API routes (/api/game/sync, /api/app-version, etc.)
│   │   └── fonts.ts            # Nunito Sans font setup
│   ├── collections/            # Payload CMS MongoDB collections
│   ├── components/
│   │   ├── game/               # Game shell, navigation, dex shells, shared primitives, features
│   │   └── ui/                 # Radix/shadcn base controls (Button, ResponsivePanel, etc.)
│   ├── context/                # User/game snapshot & action context wrappers
│   ├── data/                   # Authored static game data & generated Explore manifests
│   ├── hooks/                  # Custom React hooks
│   ├── styles/globals.css      # Tailwind 4 & live CSS design tokens
│   └── utilities/              # Battle engine, requirements, rewards, scopes, Redis, integrity
├── tests/                      # Bun unit, data-integrity, and phase regression tests
├── tools/
│   ├── content-editor/         # Local authoring helper app
│   └── redis-stable/           # Local dev Redis server
├── AGENTS.md                   # Root AI agent instructions (Codex + Antigravity)
├── Dockerfile                  # Production standalone container build (Coolify)
├── next.config.mjs             # Next.js configuration
├── package.json                # Dependencies, scripts, and release version identifier
└── payload.config.ts           # Payload CMS configuration
```
