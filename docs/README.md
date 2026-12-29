# Pokeori Documentation

Canonical documentation index for Pokeori — a mobile-first Pokémon adventure, collection, crafting, battling, and mini-game web app built with Bun, Next.js 16, Payload CMS 3, MongoDB, and Redis.

## Start Here

- **[Current Game State](current-game-state.md)** — Canonical progression map (Kanto & Johto), active frontier, live gameplay systems, and known future gates.
- **[Design System](design/design-system.md)** — Live visual tokens, typography, shared UI components, and PWA ergonomics.
- **[Architecture](architecture/README.md)** — Tech stack, `useGameAccountStore` + `GameDomainGate` sync, database schema, and folder structure.
- **[Battle Mechanics Inventory](game-data/battle-mechanics-inventory.md)** — Abilities, moves, TMs/HMs, battle powers, and TCG battle coverage.

## Sections

- **[`architecture/`](architecture/README.md)** — Runtime stack, client store & sync, MongoDB collections, and project layout.
- **[`design/`](design/design-system.md)** — Living design system plus targeted feature specs (e.g. `my-journal.md`).
- **[`features/`](features/battle-system.md)** — Deep per-feature documentation (Battles, TCG, Artisan Crafting, Navigation Performance, Economy Integrity, Pokémon Survival, Pinball, Auto Chess, Rumble, Tower Defence, Maze Chase, Azalea Gym, Bank of M.O.M., etc.).
- **[`game-data/`](game-data/battle-mechanics-inventory.md)** — Canonical inventories and audits (battle mechanics, berries, speed moves, TCG audits, Gym Leader Chronicles).
- **[`development/`](development/deployment.md)** — Coolify deployment, scripts, testing, registration/invitations, and performance runbook.
- **[`contributors/`](contributors/code-standards.md)** — Coding, UI, and Biome standards.
- **[`audit/`](audit/)** — Point-in-time QA, security, and authority audits (historical).
- **[`archive/`](archive/release-history.md)** — Archived chronological release notes (kept separate from living canonical docs).

## Documentation Rules

1. **Edit living docs in place** — never prepend or append raw release blurbs to `current-game-state.md` or `battle-mechanics-inventory.md`.
2. **Keep deep system specs in `docs/features/`** and link to them from `current-game-state.md`.
3. **Keep `AGENTS.md` and `.codex/skills/` aligned** whenever core architecture or UI primitives change.
