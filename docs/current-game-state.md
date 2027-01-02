# Current Game State

> **How to update this document:** Edit the relevant section **in place** so this file always reflects the current truth of the game. **Never** prepend or append raw version-stamped release blurbs. Put deep per-system mechanics in `docs/features/` and link here. Historical release logs live in [`docs/archive/release-history.md`](archive/release-history.md).

---

## Current Progression Frontier

- **Kanto**: Complete mainline story from **Pallet Town** through **Fuchsia City / Safari Zone**, concluding with the return to Pallet Town and boat crossing to Johto.
- **Johto**: Complete mainline story from **New Bark Town** through **Route 29**, **Cherrygrove City**, **Route 30**, **Dark Cave**, **Route 31**, **Violet City** (Sprout Tower & Violet Gym — Zephyr Badge), **Route 32** & **Ruins of Alph**, **Union Cave**, **Route 33**, and **Azalea Town** (Silver rematch, Slowpoke Well, Slowpoke Roundup, Kurt's Workshop & GS Ball, and **Azalea Gym** — Bugsy's Hive Badge & Shed TM).
- **Next Unauthored Frontier**: **Ilex Forest** (GS Ball mystery), **Goldenrod City** (PokéGear), **Union Cave B2F** / Surf-gated waters, and later Kanto endgame routes (**Cinnabar Island**, remaining Kanto Badges, **Victory Road**, **Indigo Plateau**).

---

## Progression Model

Explore combines static entries from `src/data/{tasks,locations,battles,games,shops,voyages,expeditions}`:

- **`requirements`**: Control visibility / unlock on Explore, shops, and recipes.
- **`criteria`**: Control entry, completion, or cost (`consume: true` consumes items, eggs, or Pokémon).
- **Visibility transitions**: Completed non-repeatable tasks hide automatically; secret tasks stay hidden until completed; `hide` removes superseded entries; `overrides` swaps in updated cards; `chat: true` tasks render under Conversations.
- **Core Player State**: `user-task-progress`, `user-activity-stats`, `user-inventory-items`, `user-pokedex-entries`, `user-shop-purchases`, `user-tcg-cards`, `Pokemon`, `ExpeditionRuns`, currencies, and four core skills (`catching`/Explorer, `battling`/Trainer, `researching`/Researcher, `artisan`/Artisan). Ranked PvP tracks an Elo rating (starting at 1000) without skill XP.
- **Roster exclusivity**: Each owned Pokémon holds at most one active role at a time — Boxed, Companion (Partner), or Battle Team.

---

## Main Game Flow — Kanto

1. **Pallet Town & Guided Orientation**:
   - `tutorial-1` grants the Starter Ball for choosing any region's starter (Lv. 5, permanently release-locked; `Careless Trainer` offers a one-time Lv. 5 replacement if previously lost).
   - `pallet-town-orientation` runs the mandatory 9-step guided tutorial expedition (Cry, first battle, Field Research, Route 1 Catch, Rival selection, wrap-up) ending at hidden `tutorial-16` ("Adventure Awaits!"), which grants `kanto-badge-case` and unlocks Daily Challenges, open Route 1, Artisan glove-patching (`pallet-artisan-basics`), TCG Maniac intro (`base1` Base Set binder), Prof's Daily Ball Bundle (`oaks-balls`), Prof's Scrip Shop (`retro-trainer-cards`), and the three broad Pallet tracks (`explore-1`, `researcher-life-1` → Stats Module at Researcher 7, `champions-path-1`).
2. **Viridian City & Viridian Forest**:
   - `explore-viridian` opens Viridian Poké Mart, Pokemon Center Chansey Wheel (`chansey-wheel-viridian`, 3 League Tickets/spin), Route 22 (with optional Rival battle & hidden `discovering-victory-road` 8-badge check), and the Cut-gated `viridian-shrub` (`a-light-in-the-dark` → **HM05 Flash**, plus Mr. Mime trade).
   - Viridian Forest introduces the Buggy 4, `buggy-gauntlet-grid-adventure` (5-room Alpha Butterfree/Beedrill gauntlet), Bug Maniac (`binder-base2` Jungle binder, `craft-tiny-bug-armour`, Net Ball recipe), `tree-top-tyke-build` (unlocks Pinsir/Scyther), Secret Garden (starter habitat → Bulbasaur), and `viridian-exit`.
3. **Pewter City & Boulder Badge**:
   - `explore-pewter` opens Route 2, Pewter Poké Mart (`pewter-item-identify` / EX), **Pokemon School** (mechanics lessons + 12-question Pop Quiz chain awarding `magical-lamp`), Pewter Museum (fossil identification & Fossil pack loop), and **Pewter Gym** (Brock, Lv. 15 cap → **Boulder Badge**, `tm-wave-breaker`, unlocks `pewter-roadblock` to Route 3).
4. **Route 3 & Mt. Moon**:
   - Route 3 trainer chain leads to the Rocket-occupied Pokemon Center (`magikarp-secret-deal` Shadow Magikarp, release-locked) and the multi-floor Mt. Moon ladder progression (`1F` → `B1F` → `B2F`) against Team Rocket, ending with Miguel (`binder-base3` Fossil binder, Fossil hunting voyage & excavation) and `mt-moon-exit`.
   - Side paths: Clefairy Cavern (`mt-moon-strange-wall` → Agent Mira), Mt. Moon Expedition (`mt-moon-expedition-map`).
5. **Route 4 & Cerulean City (Cascade Badge)**:
   - Route 4 scientist chain (`snake-science`) opens `explore-cerulean-city`: Cerulean Poké Mart, Nugget Bridge & Rocket recruitment choice, robbed house (`tm-dig`), Bike Shop trade, Razz Berry Crushing (`cerulean-berry-shop` for Ball Bags, Material/Apricorn Pouches, Skill Journals), **Cerulean Gym** (Misty → **Cascade Badge**, `tm-bubble-guard`), and `cerulean-city-complete`.
   - Side starter habitats: **(Not) Cerulean Cave** (Charmander) and **Vermilion Cove** (Squirtle) upgrade to cost-free Catch/Battle/Study pools after 3 catches.
6. **Routes 5–6, Vermilion City & S.S. Anne (Thunder Badge & Cut)**:
   - Route 5 (Day Care & Egg program, Underground Path) → Route 6 → `explore-vermilion-city`.
   - **Pokemon Fan Club Expedition** awards the **VS Seeker** (1-hour cooldown dynamic 3v3 trainer battles).
   - **S.S. Anne Repair Duty** awards **HM01 Cut** and unlocks evening dock visits & Captain's Credit shop (`tm-sea-breeze`).
   - **Vermilion Gym** (Lt. Surge, charge-balancing Magnemite Circuit + Gym Challenge → **Thunder Badge**, `tm-storm-cloud`) enables Cut blockers across Kanto (Viridian shrub → Flash, Pewter museum shortcut, Route 9).
   - Side routes: Route 11, Diglett's Cave (Whack-a-Diglett & **Underground Society** TCG lead-in).
7. **Routes 9–10, Rock Tunnel, Lavender Town & Pokémon Tower**:
   - Route 9 Cut shrub → Hiker outfit crafting → Route 9 Pass → Route 10 landslide (3 Voltorb) & optional Plant Store Room → **Rock Tunnel** (HM05 Flash Echo Map traversal, repeatable underground mining, Hidden Steelix chamber, Rock Slide tutor).
   - **Lavender Town**: Poké Mart (Great Balls), Name Rater/Deed Poll, Mr. Fuji disappearance lead-in → **Pokémon Tower** (Silph Scope, **Spirit Channeling** unlock, Fuji's Glasses memory Chronicle → points to Celadon Police HQ).
8. **Celadon City, Saffron Turn & Tower Summit**:
   - Celadon Police HQ → Detective **Ray Choo** partnership (`tag-team` four parallel leads: Rocket-owned Department Store, Celadon Mansion, **Celadon Gym** / Erika → **Rainbow Badge** & `tm-protective-pollen`, and Game Corner high-stakes room).
   - `regroup-effort` & `a-stone-for-a-friend` → **Saffron City blackout ambush** (`docs/features/story-takeover.md`) → `celadon-timeline-divergence`.
   - Post-divergence: recover the sealed poison dead drop behind Celadon Dept. Store, return with Choo to **Pokémon Tower Summit** to soothe Kita's spirit and claim the **Azure Flute** (wakes Silence Bridge Snorlax on Route 12).
   - Secret side task: `nesting-season` awards **HM02 Fly**.
9. **Routes 12–15, Fuchsia City, Safari Zone & Johto Crossing**:
   - Silence Bridge Snorlax → Routes 13, 14 (Junkyard Crew), 15 → `explore-fuchsia-city`.
   - Join the **Fuchsia Research Institute** (Researcher's Pass) → follow four Safari habitat clues (Central → East → West → North) → **Fuchsia Gym** (Koga invisible-wall trial → **Soul Badge**, `tm-swift-poison`).
   - Complete **Safari Zone Grand Expedition** (awards **HM04 Strength**) → Koga identifies Toxicroak toxin + unknown energy-twisting compound → earn a fresh Chansey Egg in Central Safari for the antidote.
   - `fuchsia-what-now` returns to Pallet Town → `pallet-an-acorn-to-an-oak` & `pallet-catching-up-with-choo` → boat crossing to **Johto**.

---

## Main Game Flow — Johto

1. **New Bark Town, Routes 29–30 & Cherrygrove City**:
   - `new-bark-a-whole-new-world` → Elm's Lab (`new-bark-the-pokemon-professor`) points west along **Route 29** (day/night Sentret/Hoothoot pools, optional Ethan/Lyra rematch, Stamp Rally intro, New Bark harbour fishing, Researcher's Lens task).
   - **Cherrygrove City** guide points north along **Route 30** to **Mr. Pokémon's House**, where Oak recognizes the tainted Crystal's energy signature.
   - Return to Elm's Lab (`new-bark-a-common-frequency` → Rocket Ball embargo & stolen Crystal discovery) → trace the red-haired thief from New Bark Harbour into **Dark Cave**.
2. **Dark Cave & Shadow Dedenne Awakening**:
   - Navigate **Dark Cave West** (Flash + Rock Smash wall breakthrough) and **Dark Cave East** (underground mining, Golem encounter, camper's bag, thief battle to reclaim the Shadow Crystal).
   - Return the camper's bag at the harbour → Elm's Lab (`Returning with the Crystal` → `The Professor's Impulse`, consuming the Shadow Crystal → `It Hatched!` scripted Shadow Dedenne hatch; see [`docs/features/johto-shadow-egg.md`](features/johto-shadow-egg.md)).
   - Unlocks optional **Bank of M.O.M.** in New Bark Town (`docs/features/bank-of-mom.md`) and opens **Route 31** toward Violet City.
3. **Route 31, Violet City, Sprout Tower & Violet Gym (Zephyr Badge)**:
   - Route 31 (day/night pools, pond fishing, Bug Catcher Wade, optional Roger of the Ruins shard exchange, Named Pokémon Rapid Jim) → `Explore Violet City` (Violet Poké Mart daily 3-Poké-Ball reserve, Violet Trainer Academy EV Scanner turn-in for Magical Lamp, Primo TV Studio `Eggs, Take Five`).
   - **Sprout Tower** (`docs/features/sprout-tower-mainline.md`): 6 Sage trials (Onix fee, 2F battles, 20 Cheri Berries, B1F catches, Onix Snake berry squashing, Cherrygrove Mart Cheri Wine delivery) → **Elder Sage Li** → `Li's Last Stand`.
   - **Violet City Gym**: 3-room one-way Flying-type gauntlet (Bird Keepers Abe & Rod + **Falkner**; Levitate and unpopped Air Balloon are hidden legal exemptions) → **Zephyr Badge**, **TM: Mirror Wing**, and `A Chat with Falkner` opening Route 32.
   - Optional post-gym Sprout Tower loop: **New Roots Challenge** (5-room Grid Adventure cash/XP pot + 100-clear `Sagely Success` milestone).
4. **Route 32 & Ruins of Alph Detour**:
   - Route 32 (day/night pools, HGSS fishing, Headbutt, Rock Smash + Shell Bell at 10 catches, 9-trainer sequence).
   - Mandatory detour between Camper Roland and Youngster Gordon: **Ruins of Alph** (`Research RUINED!` → 10 outdoor Field Research runs → catch the Lv. 20 graffiti **Smeargle** → `Relieved Researcher`, adding Smeargle at 10% outdoors and unlocking optional **Violet City Artist** 18-Paintbrush Sketch mastery chain).
5. **Union Cave & Route 33**:
   - **Union Cave** (Shady Seller Rocket teaser → three successive 3-room boulder-chasm Grid Adventures `Traversing Union Cave 1–3` ending at Alpha Sandslash).
   - Clearing Stage 2 opens **Union Cave B1F** (including optional secret Cyndaquil quest: `Furious Firebreather` → XL+ Onix companion → Onix Snake 400 pts → 3-chamber Typhlosion corridor → permanently adds 10% Cyndaquil to B1F).
   - Clearing Stage 3 opens `Exiting Union Cave` → **Route 33** (day/night pools, Hiker Anthony 2v2 battle).
6. **Azalea Town, Slowpoke Well, Kurt's Workshop & Azalea Gym (Hive Badge)**:
   - `Explore Azalea Town` → `Eavesdropping` (Proton & **Silver** rival 3v3 rematch) → `Silver` → Kurt asks the player to investigate **Slowpoke Well**.
   - **Slowpoke Well**: navigate sleeping Slowpoke, cavern deeper exploration, and confront the tail-collecting ex-Rocket trio → report to Kurt → **Slowpoke Roundup** (round up 30 Slowpoke away from Shellder/Cloyster) → `Slow Success`.
   - `Slow Success` branches into four concurrent milestones:
     - **The Boss Man**: reunite with the former Rocket trainers, meet their ex-boss Proton, learn Ariana has taken over, and accept his invitation to a campfire without revealing Shadow Pokémon, the poison, or the Saffron incident. Giovanni’s fate remains undisclosed. Completing this task unlocks **The Good Old Days**, Proton’s first Chronicle (Rocket’s early distribution network, the Executives, Silph investment and Porygon’s creation), with interactive freight, research and laboratory activities. Completion opens **The Most Powerful Pokémon**, a second Chronicle covering the southern isles discovery, confidential research and Mewtwo’s celebrated public debut (completion awards 1 Mew research XP in addition to Explorer XP). The final Chronicle, **The Day I Walked Away**, unlocks after the second and covers the repurposed lab, the incident as Proton understands it, the executive power struggle and his departure, with two interactive recruit-training activities. The cause of the incident and Giovanni’s actual fate are not established.
     - **Only You Can Start Forest Fires**: meet Azalea’s charcoal maker and unlock a repeatable exchange of 30 basic Wood Scraps for one Unstable Charcoal.
     - **Kurt's Workshop**: Apricorn crafting lessons and **GS Ball** creation (`KURT_MYTHICAL_BALL_TASK_ID`) from the golden and silver Apricorns.
     - **Azalea Gym** (`docs/features/azalea-gym.md`): `Talk of the Town` grants the Spinarak icon (equip to wear costume; puzzle has no team type restriction) → 8-room **Web Routing** silk-reel & rope-ladder Grid Adventure → **Bugsy** (Bug-only Battle Team including reserves, 3v3 active, Lv. 50 cap: Scyther, Butterfree, Beedrill) → **Hive Badge** & **TM: Shed**.
   - Once the player has the Hive Badge and completes Proton’s third Chronicle, **The Mysterious Girl… Again?** reprises the encounter from Violet City. Following her unlocks the **Ilex Forest** subregion.

---

## Optional & Side Progression Tracks

- **Underground Society (TCG Guild)**: 10-rank collector guild unlocked from Diglett's Cave (`docs/features/tcg-system.md`), with set showcases, booster box deliveries (₽2,500 + 250 Society XP), Promo Counter at Rank 2, and one-click duplicate transfer at Rank 3.
- **Gym Leader Chronicles**: Curated anthology adventures per Gym Leader with custom rules and copy (`docs/game-data/gym-leader-chronicles-story-bible.md`).
- **Named Pokémon**: Rare authored wild replacements with fixed natures/IVs/EVs and 5× battle reward rolls (e.g. Route 31 **Rapid Jim** Bellsprout 1/16, Rock Tunnel **Oligarch Ron** Alpha Onix 1/64).
- **Roaming Legendaries**: ~1/256 rolls in ordinary Kanto (Legendary Birds) and Johto (Legendary Beasts, gated by Clear Bell) wild catches/battles, plus Ho-Oh & Lugia shadow Snaps.
- **Bank of M.O.M. & Stamp Rally**: Optional New Bark Town savings account (`docs/features/bank-of-mom.md`) and daily PokéMiles stamp cards (`docs/features/stamp-rally.md`).
- **Kid Mode**: Signup-selectable solo play mode with sprite-led questions, +20% PvE stats, and social/PvP/leaderboard surfaces server-blocked.

---

## Core Gameplay & Mini-Game Systems

Detailed rules live in `docs/features/` and `docs/game-data/`:

- **Battle System**: Stance-based PvE/PvP singles & doubles, 1.35× STAB, held items, EV yields, Battle Powers, and hourly VS Seeker ([`features/battle-system.md`](features/battle-system.md), [`game-data/battle-mechanics-inventory.md`](game-data/battle-mechanics-inventory.md)).
- **Field Research**: Equal rotation across Count Survey, Observation, Snap, Cry (omitted when muted), Compare, 360 Investigation ([`features/360-investigation.md`](features/360-investigation.md)), and Gather basket bonus round ([`features/field-research-questions.md`](features/field-research-questions.md)).
- **Artisan Crafting**: Materials, Apricorns, Poké Balls, Battle Observers/Research Kits, held-item tiers, and Collections foil recipes ([`features/artisan-crafting.md`](features/artisan-crafting.md)).
- **Collections & Rumble**: Unified Collections pocket housing TCG Binders, Booster/Rumble Packs, and 1,420 collectible Pokémon Rumble figures ([`features/tcg-system.md`](features/tcg-system.md), [`features/pokemon-ring-battle.md`](features/pokemon-ring-battle.md)).
- **Berries & Nature Herbs**: 101 berries registered (68 standard + 33 Hyperspace; EV berries usable in Training Items; see [`game-data/berry-catalogue.md`](game-data/berry-catalogue.md)) and 21 Nature Herbs (36% combined target nature odds on Catch entry).
- **Server-Verified Arcade & Puzzle Engines** (including Kanto → Test showcases):
  - **Grid Adventures & Web Routing** ([`features/azalea-gym.md`](features/azalea-gym.md), [`features/grid-sprite-sets.md`](features/grid-sprite-sets.md))
  - **Pokémon Survival V4** ([`features/pokemon-survival.md`](features/pokemon-survival.md), [`features/survival-arena-v4.md`](features/survival-arena-v4.md))
  - **Pokémon Pinball** ([`features/pokemon-pinball.md`](features/pokemon-pinball.md))
  - **Pokémon Auto Chess V2** ([`features/pokemon-auto-chess.md`](features/pokemon-auto-chess.md))
  - **Pokémon Defence** ([`features/tower-defence.md`](features/tower-defence.md))
  - **Maze Chase** ([`features/maze-chase.md`](features/maze-chase.md))
  - **Magnemite Circuit** (charge-balancing wire puzzles), **Fishing**, **Underground Mining**, **UFO Catcher**, **Match 3**, **Onix Snake**, and more ([`features/mini-games.md`](features/mini-games.md)).

---

## Known Future Gates

- **Johto onward**: Ilex Forest (GS Ball payoff), Goldenrod City (PokéGear & shops), Union Cave B2F / Surf-gated waters.
- **HM03 Surf (`tm-surf`)**: Defined as a battle move and future field gate; no player acquisition source yet.
- **Kanto endgame**: Cinnabar Island, remaining Kanto Gym Badges, `viridian-victory-road` 8-badge gate, Victory Road, Indigo Plateau, Cerulean Cave, Saffron Poké Mart (`underground-tcg-sabrina-shenanigans` Gym Challenge pack gate).
- **Unauthored acquisition sources**: Newly registered standard/Hyperspace berries, Nature Herbs, Dense Crystals (for non-Normal/non-Shiny rarity evolution/items), remaining Battle Power key items (`tera-orb`, `mega-bracelet`, `z-ring`, `dynamax-band`, `v-crown`, `book-of-shouts`, `weather-orb`, `circadian-stone`, `griseous/adamant/lustrous-orb`), and repeatable Rumble Pack drops.

---

## Architecture & UI Pointers

- **Client State & Sync**: [`docs/architecture/state-management.md`](architecture/state-management.md) (`GameShell`, `useGameAccountStore`, `GameDomainGate`, delta sync, domain invalidation, Redis keys).
- **Design System**: [`docs/design/design-system.md`](design/design-system.md) (live light neutral/charcoal/teal tokens, `Nunito Sans`, shared UI primitives, stage-only `game-night-*` surfaces, dancing Ditto `GameLoadingState`).
- **Performance & Budgets**: [`docs/development/performance-runbook.md`](development/performance-runbook.md) & `e2e/production-js-budgets.json`.
- **Historical Release Notes**: [`docs/archive/release-history.md`](archive/release-history.md).
