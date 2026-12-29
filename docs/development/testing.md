# Testing Strategy

- Training Memories: `bun test tests/candy-leveling.test.ts tests/memory-discovery.test.ts` covers the real item-use reward path, tier limits, existing-TM exclusion, no-op consumption protection, unchanged Pokémon state, and the shared secret's six 1-in-256 sources.

- My Journal: `bun test tests/explore-journal.test.tsx` checks that the task-style card only renders in Dailies without exposing the note until opened, uses the furthest authored checkpoint rather than completion order, keeps Celadon’s briefing while leads are in progress, and references unique one-time tasks.

- The retired timing-bar Mining assertions were removed from arcade and rhythm coverage. Existing progression assertions now read Metal Scrap and fossil chances from Underground Mining wall configuration, and Brock's Chronicle expects the excavation game type. Route mining uses one weighted loot pool for all treasure slots; Mt. Moon's mutually exclusive Expert Advice entries encode the per-slot rate changes.

- Underground Mining: `bun test tests/underground-mining.test.ts tests/underground-mining-session.test.ts` verifies the boolean `complete` schema, both reward policies, hidden treasure metadata, one full-size masked sprite per 2×2 item, configurable rectangular footprints, and natural collapse. The isolated session fixture runs the real strike/completion server handlers with authenticated storage, checking owner isolation, invalid/stale requests, rate/lock/CAS failures, rejected early completion, forged result/reward claims, non-gem loot and quantities, strict no-reward failures, clear/collapse cleanup, receipt replay, and transaction failure/rollback/retry. The development-only `/ui-test/underground-mining` fixture mounts the real game client, result overlay, and replay flow with deterministic gem/fossil/stone loot and isolated session storage; enable it with `POKEORI_UI_TEST=1`. Add `?complete=true` for strict rewards. It awards no real account rewards.

- Fishing tables: `bun test tests/fishing-item-pool.test.ts tests/fishing-keep-net.test.ts tests/fishing-keep-net-requirements.test.ts tests/alpha-pokemon.test.ts` verifies 50/50 hook balance, opposing two-point slot shifts, common/rare table boundaries, all eighteen base materials, 1–2 quantities, Broken Ball gates, all eleven five-slot stone gates, unique reservations, equal rare weights, and Golden Scale rare boosts. The existing isolated capture fixture now also exercises real casts, hooks, stable bundle quantities, net storage, and local-pool override/fallback.

- `bun test tests/razz-rhythm-balance.test.ts tests/rhythm-timer.test.ts` verifies standard/EX crushing opportunity counts, seeded perfect maxima, Good/Great/near-perfect reward tiers, and server-verified timed completion. The balance calculations are recorded in `docs/game-data/razz-berry-crushing-balance.md`.

- `bun test tests/ball-bag.test.ts` checks Ball Bag odds and sprite reuse, actual inventory opening and reward rolls, independent bonuses including the one-in-a-million Master Ball, missing stock/authentication, receipt replay, and transaction rollback on reward failure.
  `bun run test:e2e e2e/ball-bag.pw.ts` checks phone/desktop Inventory Open controls, the odds description, and drawer bounds.

- Rhythm deadlines: `bun test tests/rhythm-timer.test.ts` verifies the 20-second Razz and 60-second EX rounds with server-verified scoring, adjusted timers, saved-session repair, and unchanged untimed survival modes. `bun run test:e2e e2e/rhythm-timer.pw.ts` verifies timed completion reaches the result screen exactly once and disables further hits.

- Tower spirit trials: `bun test tests/pokemon-tower-trials.test.ts tests/pve-rival-start-battle.test.ts` checks all thirteen rules, the trainer chain and Shadow Surge handoff, resource caps, dual-type acceptance, participating-team selection, preserved full-team bans, rejected teams, starting status on reserves/immunity/non-persistence, and Angelica's double-battle entry.
  `bun run test:e2e e2e/tower-trials.pw.ts` verifies the actual Explore drawer at phone and desktop widths, including the rule, ordered participant preview, excluded reserve slot, and team-management link.

- Held-only berries: `bun test tests/battle-item-effects.test.ts tests/pve-turn-engine.test.ts tests/generated-data-integrity.test.ts` checks that berries have no manual player/trainer effects, loose berries cannot be consumed as trainer items, and existing automatic held healing/status effects, berry ability interactions, and consumption persistence remain covered.

- Starter area unlocks: `bun test tests/data-references.test.ts tests/requirements-semantics.test.ts` checks that Garden Trust, Growlithe Knows the Way, and Cove Regular require three successful catches from their own area, exclude failed attempts, accept existing catch totals, and unlock variants without item or time entry criteria.

- Chansey wheel daily gates: `bun test tests/game-schema.test.ts tests/requirements-semantics.test.ts tests/prize-wheel.test.ts` verifies all seven wheels retain their two-ticket costs, reject a second same-day completion, reopen the next UTC day, and keep each wheel's daily lock independent.

- Doubles sprite-grounding checks in `e2e/double-battle-layout.pw.ts` compare player/opponent shadow offsets and widths at 320px, 390px, and 1280px; visual screenshots are saved under `test-results/` for mobile and desktop review.
- Doubles: `bun test tests/double-battles.test.ts tests/battle-action-api.test.ts` covers authored PvE/PvP entry points, two-action validation, explicit targets, full spread hits, Follow Me and Ally Switch, partner-ability hooks, per-lane faint replacements and PvP perspective, the shared battle action API, and fresh lane-specific presentation events. `bunx playwright test e2e/double-battle-layout.pw.ts` checks the shared battlefield, side-by-side HUDs, player/enemy sprite depth, targeting before action, automatic second-actor/turn submission, singles-style item and move drawers, ally/spread overrides, production-paper log palette, and sequential actor/HP animation at 320px, 390px, and 1280px through a development-only fixture; it requires the isolated test MongoDB/Redis services described below. `bun run validate:data` verifies TM form/research references and the reward-free Kanto/Test trial. Production smoke should enter the trial on phone and desktop, then run one friendly and one ranked doubles battle to check queue separation, target selection, per-lane faint replacement, and four-lane visual order.
- Events: `bun test tests/game-events.test.ts tests/event-runtime.test.ts tests/rarity-chances.test.ts` covers schedules, manual enable/disable transitions, conflicts, stable identities across reactivation, private access, rarity thresholds/ties/inheritance, acceptance, task expiry/grace, paused task progress, and notification deduplication per activation. `bun run test:e2e e2e/event-studio.pw.ts e2e/notification-settings.pw.ts` covers phone/desktop structured authoring, publishing manual events switched off, repeated enable/disable actions, and notification preferences. Event Studio's browser fixture uses an isolated transport; production dispatch and real database transactions still require deployment smoke checks.

- `bun test tests/notifications.test.ts tests/image-cache.test.ts` checks opt-in defaults, outbound endpoint restrictions, private subscription access, owner isolation, successful/partial/expired delivery, retry persistence, voyage timing/deduplication, UTC resets, and service-worker display/click behavior alongside image-cache compatibility. `e2e/notification-settings.pw.ts` checks off states, unsupported-browser instructions, and mobile/desktop bounds without requesting permission on load. Real iOS/APNs delivery still needs the Home Screen checks in [Device notifications](../features/notifications.md).

`bunx playwright test e2e/grid-adventure.pw.ts` exercises the multi-room checkpoint fixture across external activity returns. `tests/rock-push-verification.test.ts` replays the authored open-choice course and checks its three-of-five Route 1 battle win condition against server-recorded activity wins.

Grid movement: `bun run test:e2e e2e/trainer-appearance.pw.ts -g 'grid walking'` checks all three grid variants at phone and desktop widths. Browser animations are paused at known times to verify the 360ms movement/cycle duration, half-cell translation, all four 90ms walking frames, the standing frame on arrival, and immediate movement with reduced motion enabled. Rock Push also checks undo, restart, and facing a blocked cell.

Trainer appearance: `bun test tests/trainer-appearance.test.ts` covers gender validation, legacy defaults, sprite-sheet dimensions, and directional frames. `bun run test:e2e e2e/trainer-appearance.pw.ts e2e/trainer-settings.pw.ts` checks phone/desktop editing, cancel/save, keyboard selection, and all three characters across the real grid renderers. `bun run test:security:integration` also verifies authenticated customization persistence, invalid values, owner isolation, and trainer sync against disposable services.

`bun test tests/evolution-moves.test.ts` verifies all authored move-evolution requirements, source-form TM compatibility, saved assignment matching, unknown-move rejection, and preservation of other evolution item conditions.

Pokeori uses Bun's built-in test runner for utility, data-integrity, and
schema validation tests.

## Test Types
### Unit Tests
- Test utility functions (`src/utilities/`)
- Test custom hooks (`src/hooks/`)
- Test game logic (battle engine, reward calculations)
- Test API helper behavior, such as request IDs and error response shape

### Integration Tests
- Test API routes (`src/app/api/`)
- Test Payload CMS collections
- Test data fetching functions
- Test static data references across tasks, rewards, shops, games, and unlocks

### E2E Tests
- Test critical user flows (login, catch Pokemon, battle)
- Use Playwright (already has Playwright config in root)

## Current Coverage
- `e2e/box-eggs.pw.ts` checks origin artwork, the warming and ready Egg dialogs, and the hatch caption contrast at phone width using account-free fixture data.
- `bun test tests/shop-requirements.test.ts` checks the PokéMiles Shop unlock, price order, reward data, and the Unusual Egg’s shiny sprite treatment in the shop. Its settlement fixture checks that a full Box or a failed receipt rolls back the whole purchase, and that retrying a successful purchase cannot charge or grant the egg twice.
- `tests/data-references.test.ts` checks the unique Kanto history book's 1% secret drops across Route 1 catches, battles, and research, and the regular Steelix boss. Route 1 mastery fixtures include the new book; `tests/item-sprite-index.test.ts` verifies its shared book sprite alias.
- `tests/alpha-pokemon.test.ts` covers 1-in-55 battle and capture Alpha odds/exclusions, standard post-battle variant catches on opted-in routes, normal catch timing/rates, special-content opt-outs, one guaranteed perfect IV/252 HP EVs, XXL/XXXL thresholds, reward multipliers, and the single-use capture handoff. `tests/battle-level-cap.test.ts` verifies Alpha wild battles cap player levels at five above the highest enemy while ordinary wild battles retain their ten-level advantage. `tests/encounter-music.test.ts` verifies Alphas keep battle music and ordinary captures retain location music. The isolated `tests/fixtures/alpha-capture-flow.ts` exercises the real encounter start, fishing cast/catch actions on all three rods, capture actions, and settlement, ensuring one ball and one Pokémon per successful capture, original stats preserved, fivefold Explorer XP, and no reroll on resume. It also verifies event captures retain their ordinary timer/rate and excludes special, event, expedition, Safari, and secret-replacement fishing catches. `tests/pve-rival-start-battle.test.ts` verifies Alpha generation, +5 levels, independent Shiny rarity, and the two-Pokémon limit.
- `e2e/alpha-pokemon.pw.ts` checks Alpha icons after battle names and before owned Pokémon names, XXXL presentation, and modal bounds at 390px and 1280px using the account-free `/ui-test/alpha` fixture.
- `tests/image-cache.test.ts` verifies content revisions, legacy sprite migration, cache reuse across releases, changed-image invalidation, and request isolation. `e2e/trainer-settings.pw.ts` covers inline settings below badges, the unframed top-right customization pencil, device audio, image download/revisit/removal, cancellation/resume, mobile and desktop bounds, and real service-worker delivery of original and Next image URLs with the browser offline.
- `e2e/move-workspace.pw.ts` covers Pokémon inspector search, Rollout assignment, close/reopen, Escape, and unsaved evolution gating at mobile and desktop widths.
- Dex layout checks exercise horizontal series/set scrolling and selection with the full binder catalog at 390px/1280px, plus all ten page skeletons without page overflow or animated spinners. Capture checks cover native keyboard activation on the ball, ignored ordinary clicks, and upward drag throws.
- Navigation feedback holds a cold route response and checks retained outgoing content, keyboard activation, stable link geometry, and responsive navigation at 390px/1280px with reduced motion (`e2e/navigation-feedback.pw.ts`). Scoped sync checks also hold a background refresh of a prefetched snapshot and verify visible data, no loading flash, and fresh cached revisits (`e2e/scoped-sync.pw.ts`). The optional standalone interaction check exercises full dashboard prefetching; development tests cannot verify production prefetch timing.
- `e2e/side-scroller-canvas.pw.ts` mounts the real authored Rattata Run and Pidgey Training clients with an isolated deterministic transport. It verifies that their 600x600 canvases paint changing frames and retain square responsive bounds at phone and desktop sizes.
- `e2e/artisan-balance-touch.pw.ts` mounts the real Artisan Balance dialog at mobile width. It verifies that a touch lock is recorded on pointer-down before release and that the synthetic follow-up click does not record a second lock.
- `e2e/carddex-duplicates.pw.ts` redistributes a real Carddex fixture's excess copies at phone and desktop widths, then verifies that the selected field note remains open with its reward receipt and retained-copy count after the card leaves the Duplicates result set.
- User-field create/update and account-unlock permissions, including forged admin input.
- Game sync authenticates once, keeps ownership tied to the authenticated user, and returns private timing metadata.
- Game-mode schema validation for every `allGames` entry.
- Static reference checks for `hide`, `overrides`, typed requirements, and item/currency/task rewards.
- Generated source-data checks for TCG binder/booster-pack coverage, mega-stone
  item coverage, Pokemon form references, and evolution item/species references.
- Requirements vs criteria behavior for lock/completion semantics.
- Game data sync scope checks.
- Catalog pagination/version/cache checks and a 32 KiB client sprite-index budget.
- Full compact-sprite parity against the authored manifest.
- Source hygiene check preventing local content-editor actions from reintroducing `eval`, and ensuring the main app has no embedded authoring routes.
- API response helper checks for request IDs.
- Rate-limit helper checks for forwarded IP parsing.
- Research action input validation for answer payloads, encounter IDs, reset
  flags, final scores, loss counts, and consumed Pokemon selections.
- Endless milestone reward integrity checks for claimed milestone exclusion,
  score normalization, and anti-cheat score ceilings.
- Continuous Snake mechanics (`bun test tests/snake-game.test.ts`): responsive
  coordinates, bounded turning, segment spacing, collisions, swept pickups,
  pointer arrival/release, and screen-relative Arrow/WASD steering with
  diagonals, opposing keys, and mixed aliases.

## Running Tests

`bun test tests/candy-leveling.test.ts tests/candy-bags.test.ts tests/pokemon-item-usability.test.ts` covers candy/bag XP amounts, minimum levels, removed tier ceilings, and unchanged friendship items. Its isolated candy fixture executes the real item action, XP reward logic, and economy settlement against an in-memory transactional adapter, checking partial/multiple levels, growth curves, capped awards, same-request writes, receipt replay, ownership/authentication, and rollback/retry after consumption failure.

`bun test tests/candy-logic.test.ts tests/candy-bags.test.ts` covers inclusive wild-candy level thresholds, independent eligible-tier rates, XL exclusion, unchanged powder/separate reward paths, Lucky Egg quantities, and Bag of Treats ingredients, quality outcomes, and friendship cap.

`bun test tests/encounter-items.test.ts` covers pre-encounter lure roll counts, authored weights, first matching/fallback selection, form and dual types, empty pools, and unchanged mid-encounter bonuses.

```bash
bun test              # Run all tests
bun run validate:data # Run Bun-backed schema, reference, and hygiene checks
bun run typecheck     # Run Bun's TypeScript checker
bun run lint          # Run Biome lint checks
bun run content-editor:typecheck # Run Bun's TypeScript checker on the local authoring app
bun run content-editor:build # Build the local authoring app
bun run test:int      # Integration tests
bun run test:e2e      # E2E tests
bun run test:security:integration # Real isolated API/transaction security tests
```

## Release validation
Before merging a release PR, run lint, typecheck, data validation, and the full
Bun test suite. After a merge, the GitHub Actions release workflow validates,
builds, and publishes the Docker image; Coolify pulls and deploys it from
GHCR. The image build skips typechecking, so the workflow validates before
compilation.
Verify the deployed `/api/health`, `/api/app-version`, and an already-open PWA
using the [deployment guide](/docs/development/deployment.md).

- `bun test tests/battle-bets-daily-settlement.test.ts` runs the Battle Bets result action against the real daily-progress matcher with isolated persistence. It checks winning and losing wagers, source-specific criteria, shared transaction requests, and stale-session receipt replay without duplicate payout or daily credit.

## Isolated browser and security integration

`bun run test:e2e e2e/navigation-feedback.pw.ts` holds cold route responses to check that mobile touch navigation highlights the latest tapped tab immediately, keeps the old page visible, and does not mark a pending tab current.

`bun run test:e2e e2e/tcg-battle.pw.ts` opens the real battle client at `/ui-test/tcg-battle` with an isolated action transport. It checks the dock and hand bounds on narrow phones, short landscape, and desktop, card inspection, turn draw markers, front and Bench placement, Evolution choices, KO/deck totals, and one-time damage cues after both NPC and PvP state updates. The browser tests save board, hand, and Evolution target screenshots in `test-results/`.

`e2e/ufo-catcher.pw.ts` exercises the real UFO cabinet at mobile and desktop
widths using a deterministic local transport. It checks cabinet/control bounds,
keyboard focus-loss release, pointer release outside the control, and persistent
miss feedback. Run it with `bun run test:e2e e2e/ufo-catcher.pw.ts`.

Start disposable services with `docker compose -p pokeori-audit-test -f compose.test.yml up -d --wait`.
Initialize Mongo once with `docker compose -p pokeori-audit-test -f compose.test.yml exec -T mongo mongosh --quiet --eval 'rs.initiate({_id:"audit-rs",members:[{_id:0,host:"localhost:27017"}]})'`.
Run `bunx playwright install chromium`, `bun run test:security:integration`, and
`bun run test:e2e`. Stop these services with the same Compose command plus `down`.
Both runners replace database credentials with loopback-only test settings.
The security runner owns Redis database 15 on port 6399 and resets that database
before each run. It starts/stops its own Next server on 3110 and prints the log path.
Playwright owns port 3101 and uses an explicitly enabled development-only UI fixture.
Do not point either runner at production or reuse its test secrets.

Security integration covers 133 assertions across actual REST, GraphQL and raw
Server Actions, collection ownership/admin boundaries, invitation reuse and
transaction rollback, bilateral friendship concurrency, authoritative arcade
checkpoints, compressed receipt replay, capture/item crash recovery, and atomic
two-player PVP settlement. Browser tests cover
recovery, keyboard/mobile access, CSP, PVP errors, artwork selection and PWA update
races. These complement unit tests; fixtures do not prove all authenticated game
flows.

PR checks compare the PR head version with its base using the two parents of
GitHub's test merge. Run **bun test --timeout 30000** for the complete suite.
The opted-in MongoDB replay runs separately on the disposable hosted runner.
Security integration gets its own runner and loopback services. The performance
workflow runs both jobs on relevant PRs, on manual dispatch and weekly on Sunday
at 04:15 UTC. Scheduled and manual runs extend the touch soak to 30 minutes.
PRs use three rounds.

The production browser smoke checks authenticated game routes and Payload admin
with enforced CSP. See [its setup and evidence](../audit/production-browser-verification.md).
It does not replace populated-account gameplay or production rollout checks.

Set `POKEORI_PROFILE_GAME_SYNC=1` when running the security integration to add a
temporary 1,000-Pokemon fixture, record scoped HTTP timing/bytes and Mongo explain
statistics, and compare every Explore read-model row with Payload's normal DTO.
The fixture and query helper reject production database settings.

## Universal fishing markers

Release 0.51.50 tests verify 0.3-point Golden Scale boosts and rare-roll boundaries, plus real early/late hooks, release/recast timeout cleanup, random occupied-slot selection, empty nets, and repeated failed-hook/release requests charging only one slot.

Fishing item-pool tests verify both currency denominations remain on every rod's common table and no currencies remain on any rare table, including the revised eligible-entry counts.

Secret replacement tests cover Staryu's five-Pool-Scale gate and 1-in-8 boundary, plus Gold Magikarp's ten-Golden-Scale gate and unchanged 99% boundary.

Relicanth coverage also verifies the five-unit Rock material requirement across bundles and the exclusive 1-in-64 roll boundary on every rod.

`bun test tests/fishing-bite-marker.test.ts tests/fishing-secret-pokemon.test.ts tests/alpha-pokemon.test.ts` checks all shared bite markers, Alpha/rarity/net-condition priority, replacement provenance, and the cast-time Alpha result surviving hook and capture without rerolling.

## Performance checks

Run `bun run perf:check` for the account-store races, Explore catalogue parity, render counters and collection-transfer checks. The synthetic catch loop uses 10, 500 and 2,000 Pokémon. Large one-catch deltas must use less than half the full roster's gzip bytes. It also checks that a fresh revisit needs no sync. These are deterministic store and payload tests, without database or browser timings.

For browser measurements use only the [isolated standalone setup](../audit/production-browser-verification.md) and temporary example.test fixtures. First seed users and Run. Use the empty player for script budgets, then seed the 160 Pokémon before the interaction profile. Set CHROME_PATH to use an installed Chromium. The performance config expects a running standalone server and skips starting Next dev.

```sh
STANDALONE_CSP_SMOKE=1 bun run test:e2e --config playwright.performance.config.ts production-csp
# After scripts/prepare-production-smoke.ts --seed-pokemon
STANDALONE_CSP_SMOKE=1 bun run test:e2e --config playwright.performance.config.ts production-interactions
```

For paired mobile runs, start matching isolated baseline and candidate builds on loopback ports 3112 and 3113. The existing harness applies 2x CPU slowdown, 90 ms latency and a 390 by 844 touch viewport with PROFILE=mobile. Use at least three samples per build. Split large menus into groups to respect rate limits.

```sh
PROFILE=mobile MENU_FILTER=inventory,box,explore SAMPLES=3 node scripts/benchmark-paired-menus.cjs > /tmp/pokeori-pairs.jsonl
PERF_GATE=1 node scripts/compare-paired-menus.cjs /tmp/pokeori-pairs.jsonl baseline candidate
```

The gate fails for errored samples, fewer than three valid pairs or a median paired slowdown above both 10% of the baseline and 25 ms. Inspect the request counts, server timing and render tail in the local report. Keep raw traces and authenticated fixtures out of git. Run the fixture cleanup after testing.

Run `bun test tests/phase11.test.ts` for phase 11 regression coverage. This is included in `bun run perf:check`.

Run `bun test tests/phase12.test.ts` for phase 12 regression coverage. This is included in `bun run perf:check`.

Run `bun test tests/phase13.test.ts` for phase 13 regression coverage. This is included in `bun run perf:check`.

Run `bun test tests/phase14.test.ts` for phase 14 regression coverage. This is included in `bun run perf:check`.

Run `bun test tests/phase15.test.ts` for phase 15 regression coverage. This is included in `bun run perf:check`.

After seeding the isolated 160-Pokémon fixture, run
`POKEORI_MOBILE_SOAK=1 bun run test:e2e --config playwright.performance.config.ts mobile-soak`.
The 30-minute touch Chromium test repeats Explore, Box, inspection and scrolling.
Compare retained heap, DOM nodes, listener counts and long tasks after warmup.
Repeat foreground and background checks on a physical iPhone separately.

Run `bun test tests/phase16.test.ts` for phase 16 regression coverage. This is included in `bun run perf:check`.

Run `bun test tests/phase17.test.ts` for phase 17 regression coverage. This is included in `bun run perf:check`.

Run `bun test tests/phase18.test.ts` for phase 18 regression coverage. This is included in `bun run perf:check`.

Run `bun test tests/phase19.test.ts` for phase 19 regression coverage. This is included in `bun run perf:check`.

Run `bun test tests/phase20.test.ts` for phase 20 regression coverage. This is included in `bun run perf:check`.

Run `bun test tests/phase21.test.ts` for phase 21 regression coverage. This is included in `bun run perf:check`.

Run `bun test tests/phase22.test.ts` for phase 22 regression coverage. This is included in `bun run perf:check`.
