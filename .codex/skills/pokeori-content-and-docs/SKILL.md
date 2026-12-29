---
name: pokeori-content-and-docs
description: >-
  Use this skill when authoring Pokeori game data (tasks, locations, battles,
  shops, voyages, expeditions, mini-games, items, moves, abilities), updating
  My Journal story beats, or editing progression and game-data documentation.
  Enforces data integrity, explore generation, and anti-bloat doc hygiene.
---

# Pokeori Content Authoring & Documentation Hygiene

Author static game content using Pokeori's existing data-driven registries and keep
documentation concise, canonical, and editable in place.

## Data Authoring Rules

- **File placement**: Add static entries under the per-area files in `src/data/<system>/entries/` (`tasks`, `locations`, `battles`, `games`, `shops`, `voyages`, `expeditions`, `items`, `moves`).
- **Route grouping**: Keep numbered route activities under their associated town or existing Explore area. Put the route name on the activity cards — do not create a separate Explore area for every route. Imported-but-empty future area files are normal.
- **`requirements` vs `criteria`**:
  - `requirements` control **visibility / unlock** on Explore and in shops/recipes.
  - `criteria` control **entry, completion, or cost** (set `consume: true` when consuming items, eggs, or Pokémon).
  - Always check `src/utilities/requirements/index.ts` and `tests/requirements-semantics.test.ts` before changing unlock semantics.
- **Replacing older Explore entries**: Use `hide` and `overrides` cleanly instead of leaving duplicate cards visible.
- **Sprites & icons**: Use existing trainer, Pokémon, item, or local sprites on story task cards and dialogue (`TaskIconDisplay`, `ItemSprite`, etc.). Never substitute generic Lucide glyphs for characters, Pokémon, or items.
- **Generated lookups**: After changing tasks, activities, or Explore entries, run:
  ```bash
  bun run generate:explore
  bun run validate:data
  ```
  Keep unrelated source-data churn out of content PRs.

## Journey Journal (`My Journal`)

When adding, moving, or rewriting a **major main-story beat**, check
`src/data/journal/journey-journal.ts` in the same change:

- Add or revise a short first-person trainer note only if the beat changes what the player needs to remember or where to go next.
- Map against an existing durable, one-time story task ID; keep entries in **authored story order** (oldest first), not completion timestamp order.
- Keep notes spoiler-safe for that checkpoint and valid across every completion order that reaches it (for parallel leads, use one briefing and one shared follow-up).
- Never add entries for routine activities, dailies, or optional side quests.
- Run `bun test tests/explore-journal.test.tsx` after any journal change.

## Documentation Hygiene (Anti-Bloat Rules)

Documentation exists to describe the **current state** of the game clearly, not to
act as an append-only release diary.

1. **Edit canonical sections in place**:
   - **Never** prepend or append raw version-stamped release blurbs (`Release 0.69.xxx: ...`) to the top or bottom of `docs/current-game-state.md` or `docs/game-data/battle-mechanics-inventory.md`.
   - Always locate the matching area or system section and update the current truth directly.
2. **Keep `docs/current-game-state.md` concise and scannable**:
   - Summarize progression milestones, unlock gates, active frontiers, and known future gates.
   - Put deep mechanics, rules tables, or authoring specs in `docs/features/<feature>.md` or `docs/game-data/<topic>.md` and link to them rather than copying paragraphs inline.
   - Keep historical release notes out of `docs/current-game-state.md` (git history, PRs, and `docs/archive/release-history.md` cover history).
3. **Update matching docs in the same PR**:
   - Progression, tasks, areas, gates, or unlocks -> update the relevant section of `docs/current-game-state.md`.
   - Abilities, moves, TMs/HMs, battle powers, or unlock sources -> update the relevant section of `docs/game-data/battle-mechanics-inventory.md`.
   - System-level behavior -> update the matching doc under `docs/features/` or `docs/architecture/`.
   - UI tokens or shared components -> update `docs/design/design-system.md`.

## Verification Checklist

1. Run `bun run generate:explore` (if Explore tasks/activities changed).
2. Run `bun run validate:data`.
3. Run `bun test tests/explore-journal.test.tsx` (if story beats changed).
4. Run `bun run typecheck` and `bun run lint`.
