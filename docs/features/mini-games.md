# Mini-Games

29 mini-game types plus the separate Field Research activity are available in Pokeori.

The frontend shares one `@haptics/react` provider. Buttons, links, and accessible
custom controls use the selection haptic on supported devices, including battle,
catch, Field Research, inventory, and mini-game controls. Flap keeps its direct
outside-playfield tap haptic. Drawing canvases and full continuous-steering
playfields keep their existing pointer handling, while their surrounding controls
use the shared feedback. Haptics respect the device's reduced-motion setting.

Game results now use server-held answers, validated puzzle transcripts, server simulation, or server-scored artwork according to the mode. Match 3 owns its board, swaps, cascades, score and revision on the server; Pachinko settles the server-simulated launch before returning playback. TCG Inspection and Diglett use server-issued rounds and stored scores. The [authority inventory](../audit/game-authority-verification-2026-09-07.md) records the contract for every authored game type, including separate Field Research.

Snap's camera shutter remains available during the active session, including between Pokemon appearances. Firing during an empty frame submits an empty answer and uses the same server-side loss and game-over rules as photographing the wrong Pokemon.

Shared result summaries display Other first, ordinary item and currency Rewards next, then Pokemon EXP, Skill EXP, Guild progress, and Research.

Run, Flap, Surf, Rhythm, Mining, Snake and Brick Breaker predict the same seeded, fixed-60Hz simulation replayed by the server. Input checkpoints save every 300 ticks (five seconds), or earlier when the input buffer fills, without pausing the local playfield while a healthy save is in flight. If a save is slow, local prediction pauses before its queued controls exceed the server's 300-input proof limit and resumes after acknowledgement. A failed checkpoint pauses the run and offers retry; a rejected proof can restore the last accepted checkpoint on retry with a new three-second countdown. Hidden tabs still pause simulation. Reload also restores the last acknowledged checkpoint; unacknowledged play may be replayed. Stored arcade sessions last at most two hours, while authored time limits still constrain simulation time. Run uses deterministic padded collision geometry; Snake/Brick Breaker use the authored playfield scaled to fit the display. Server verification does not prove human input or prevent automation.

Flap's Pidgey Training tests overlapping opaque pixels in the current player and enemy sprite frames. Both the renderer and the simulation choose animation frames from the simulation tick, and the server uses the same precomputed masks as the client. Walls and stage boundaries are unchanged. Existing saved runs retain the collision rule in their settings. After editing a Flap sprite, regenerate its mask with `bun scripts/generate-flap-collision-masks.ts` (use `--check` to verify that the checked-in masks match the sprites).

Run and Flap draw their moving scenery and game objects through a shared 600x600 Canvas 2D renderer. It interpolates the fixed-step snapshots on every display frame, including unbounded repeat-x parallax motion, while React republishes HUD-facing state at 10Hz instead of reconciling the playfield every tick. Healthy background checkpoint acknowledgements no longer reset the active simulation clock. This does not add simulation ticks or change server replay. Collision performs no main-thread pixel-mask readback, and brief foreground frame stalls can catch up through a bounded 250ms accumulator rather than permanently slowing the run.

Shared startup/completion recovery retains pending results and retries the same operation. Paid Wheel/UFO starts retain their request identity across reload until acknowledgement. PWA updates defer on fullscreen activity routes; confirmed shared completion starts a 15-second update countdown, which a new run cancels. Custom flows without that completion signal defer until an ordinary route. This is bounded checkpoint recovery for the listed arcade modes, not universal restoration of every in-progress client animation or puzzle. See [browser verification and its coverage limits](../audit/production-browser-verification.md).

## Shared spatial tile rendering

- Spatial puzzle games use sprite-set manifests registered in `src/data/games/grid-tiles`. The complete asset and scene contract is documented in [grid-sprite-sets.md](./grid-sprite-sets.md).
- The renderer uses a 16×16 logical tile and selects the largest whole-number pixel scale that fits the board up to 500px. This keeps pixel art crisp on mobile and desktop while all movement and collision logic remains cell-based.
- Architectural walls, floor blockers, and reusable objects are separate layers. Walls use connected sides and corners selected from a four-bit north/east/south/west mask. Generic blockers are explicitly authored as 1×1 or 2×2 floor-layer props; entities reference the shared object library by id and carry their own footprint and purpose.
- Grid Puzzle is the shared spatial game mode. Its `settings.variant` selects Rock Push, Rock Tunnel Echo Map, or Voltorb rules while all variants use the same palette resolver and pixel-grid board. Explore presents the Rock Push ruleset as Adventure because its boards now host multiple kinds of interactive activities. Rock Push screens may override the parent palette with `settings.screens[*].tilePaletteId`.
- Optional per-role sprite settings remain available as explicit overrides for bespoke boards, with precedence over the selected palette.
- Floor rendering uses one required common tile and optional weighted rare tiles. Rare placement is deterministic from the set id, scene seed and coordinates, defaults to 8%, and never affects collision.
- Every registered set includes source and licensing metadata. Credits are rendered in the in-app Credits & Legal dialog, and third-party packs must also be recorded in `ATTRIBUTIONS.md`.
- Cave-oriented Echo and Voltorb boards use the local `basic-cave` working set, Sabrina's Quiet Room uses `psychic-quiet-room`, Koga's Fuchsia Gym mazes use `wooden-interior`, Lt. Surge's substation uses `industrial-power`, Blaine's laboratory uses `laboratory`, and outdoor Rock Push/rooftop boards use `grass`. Unknown palette ids resolve to the default set; no external sprite pack is bundled or assigned to live content.
- `grid-adventure-test` is the single always-available Kanto/Test grid course. Three rooms combine ice slides for rocks and players, three item pickups, paired room travel, a one-way portal, an encounter checkpoint and a battle checkpoint. Both checkpoints use clear-and-resume behavior; filling the second hole finishes the course. The course allows 200 moves and 30 minutes including side activities. Separate battle, encounter, rock, ice, teleporter and Voltorb renderer test entries have been removed; authored story and route games remain.

## Locations
- Mini Game routes: `/game/games/[gameType]`
- Field Research route: `/game/field-research`
- Components: `src/components/game/` (various)
- Data: `src/data/games/`
- Utilities: `src/utilities/games/`

Mini Games and Field Research are separate runtime domains. Every activity
except `field-observation` uses the `game` domain, a `game:{userId}` Redis
session, and `game` activity-stat rows. Field Observation alone uses the
`field-research` domain, a `field-research:{userId}` session, and
`field-research` activity-stat rows. A player can therefore keep one active
Mini Game and one active Field Research study at the same time.

New Field Research sessions give one equally weighted slot each to Count Survey,
other Observation questions, Snap, Cry Recognition, Compare, and 360 Investigation.
Cry is removed from the roll when game audio is off, leaving five equal slots.
Count is half of base Observation; Kid Mode keeps its simpler question in both slots.
The server chooses the subject from the activity's eligible weighted pool.
A photo or cry round gives
30 seconds and one answer. In Snap, Pokémon are visible for one second per
appearance, and the target appears twice. Both modes use the original Field
Research activity for entry rules, progress, and success reward rolls.
Snap, Cry and Compare use a normal survey roll to calculate trainer Researcher
XP but do not roll bubble loot. Observation and 360 Investigation retain
tappable bubbles. In Snap, Cry, Compare, and 360 Investigation, a win gives
the subject form and active companion 3 Pokémon Research XP each, gaining
+1 at Researcher levels 18, 50, 70 and 100. These modes use standard shiny
odds and modifiers, including the level 5 form research reroll. A verified
shiny success offers one standard catch attempt. Resuming keeps the original
mode and shiny roll.

Grid Adventure can launch any authored Mini Game or Field Observation
as an interactive object. The parent board uses a dedicated `grid-adventure`
session while the child runs in its normal `game` or `field-research` domain.
The client start-action recovery wrapper preserves the exact object key on the
initial request and retries, allowing the server to enforce the placement guard.
The return result is matched to the authored object and activity wins are
verified from the board's start-time baseline before success is recorded.
Chance-game results launched from a Grid Adventure also update that activity
counter, while standalone paid attempts continue to use their game-specific
settlement only. This lets the parent verify completed slot, Pachinko, Prize
Wheel, UFO Catcher, Coin Pusher, and fishing interactions on return. A
completed session is distinct from an activity win, so a Slots session with no
winning spin returns as a loss for the board proof. Object placements disappear
on success by default; `removeOnSuccess: false` keeps an object visible and
available to interact with again. A persistent placement only counts once toward
the board's distinct-activity win condition. Grid-launched result screens hide
replay controls. Slots and Pachinko use the shared result flow to return to the
saved grid when the player leaves the machine, and forward the server-verified
activity outcome separately from successful session settlement.

Grid Adventure object placements can carry the same `requirements` and
`criteria` rules used by Explore entries. Placement and linked-activity
requirements determine which objects are present when the board snapshot is
created. Placement and activity criteria leave the object visible while
disabling its A/E interaction until they are met. The server checks the rules
again on interaction and child-session start, and routes item, currency, and
Pokémon consumption through the existing criteria handling. Floor prizes also
support requirements; a board pins one server-generated roll at entry and uses
it for every conditional object and prize. The Buggy, Feathered, and Ghost
Gauntlets' center floor materials always appear on floors two through four. In each
Gauntlet, the center candy on the final floor is guaranteed, while the two
corner candies share a one-in-five roll.

Icon rewards already present in a player's unlocked-icon list are omitted from
the result summary, so replaying content only shows icons the player newly
unlocked.

Chronicle battles do not write ordinary battle activity-stat rows. When a
Chronicle battle is launched from a matching Grid Adventure, its server-side
settlement receipt is kept with the parent session and included in the board's
activity proof so returning from the battle can still be verified.

When a wild battle launched from a Grid Adventure offers an optional catch,
starting that catch preserves the parent board return path. The battle victory
is already settled, so either catching or missing the Pokémon returns to the
board as a successful battle interaction; the catch result does not spend a
Grid Adventure life or replace its completion rewards.

Legacy `/game/research` and `/game/research/encounter` links resolve the
player's old active session and redirect to its canonical route. Legacy
`research:{userId}` sessions migrate lazily on first read.

Installed PWAs suppress outward horizontal touch gestures that begin at the
left or right viewport edge so browser history navigation cannot close an
active game. The guard is limited to standalone display mode and leaves taps,
vertical movement, inward swipes, and the game's own touch handlers intact.
This supplements the app shell's `overscroll-behavior: none` fallback for
WebKit, which may still permit history swipes despite that CSS property.

## Available Games
| Game | Route | Description |
|------|-------|-------------|
| Compare | `/game/games/compare` | Compare Pokemon stats |
| Cry | `/game/games/cry` | Guess Pokemon by cry |
| Identify | `/game/games/identify` | Identify Pokemon from silhouette |
| Silhouette | `/game/games/silhouette` | Similar to Identify |
| Snap | `/game/games/snap` | Pokemon photography |
| Slots | `/game/games/slots` | Slot machine |
| Flap | `/game/games/flap` | Flying obstacle course |
| Underground Mining | `/game/games/underground-mining` | Excavate a layered wall with pickaxe and hammer before it collapses |
| Spelling | `/game/games/spelling` | Spell Pokemon names |
| Fishing | `/game/games/fishing` | Catch Pokemon while fishing |
| Field Observation | `/game/field-research` | Watch a timed research frame with route and global random spawns, then answer a server-generated observation question |
| TCG Battle | `/game/games/tcg-battle` | Server-resolved simplified card battles using saved 15-card TCG decks |
| Run | `/game/games/run` | Endless runner |
| Surf | `/game/games/surf` | Portrait Lapras obstacle course or server-verified wild Pokemon catch course |
| Grid Puzzle (Rock Push) | `/game/games/grid-puzzle` | Shared grid puzzle ruleset for pushing boulders into holes and goals |
| Prize Wheel | `/game/games/prize-wheel` | Spin for rewards |
| Pachinko | `/game/games/pachinko` | Physics ball drop with bucket rewards |
| Grid Puzzle (Voltorb) | `/game/games/grid-puzzle` | Voltorb discharge ruleset that clears rubble and opens an exit |
| Diglett Tunnel Tap | `/game/games/diglett-tunnel-tap` | Reflex tunnel game where Diglett score and Dugtrio punish rushed taps |
| Magnemite Circuit | `/game/games/magnemite-circuit` | Rotating circuit puzzle for powering route machinery |
| Grid Puzzle (Echo Map) | `/game/games/grid-puzzle` | Dark movement maze with one opening echo reveal and hidden hole traps |
| Art Academy | `/game/games/art-academy` | Timed Pokemon sprite-copying study with an extracted artwork palette and server-scored canvas |
| Battle Bets | `/game/games/battle-bets` | Single-stake Fun Token wagering on AI-vs-AI Shadow battles |
| Brick Breaker | `/game/games/brick-breaker` | Paddle-and-ball mineral survey with authored brick layouts, waves, and collectible rewards |
| Onix Snake | `/game/games/snake` | Free-turning Onix cave survey with growth, speed progression, and collectible rewards |
| Match 3 | `/game/games/match3` | Crystal swaps and cascades |
| Rhythm | `/game/games/rhythm` | Timed matching inputs; score-milestone mode still ends at the authored deadline |
| Sliding Puzzle | `/game/games/sliding-puzzle` | Restore a picture by moving tiles |
| Procedure Order | `/game/games/procedure-order` | Hold and drag a step on touch, or drag it with a mouse. On a keyboard, press Space to pick it up, use the arrow keys, and press Space to drop it. Check order submits a guess. |
| TCG Inspection | `/game/games/tcg-inspection` | Study cards and answer inspection questions |
| UFO Catcher | `/game/games/ufo-catcher` | Timed claw controls and prize collection |

## Rewards
- Berries
- Pokedollars
- Items
- Research XP, either authored as a flat one-off reward or generated from `skillXp`
- Endless score games author one-time rewards under `settings.endless.milestones` and score-scaled rewards under `settings.endless.repeatingRewards`. Repeating rewards can set `random: true` for Run, Flap, or Surf collectible spawns; these must be touched by the player and can use either a numeric interval with 25% variance or an authored `{ min, max }` score interval for explicit random cadence. Random collectible rewards show in Explore details by reward name only without point or chance labels. Non-random score rewards show the full score reward range and label each previewed reward with either the score threshold or repeating point interval.
- Run variants can set `pointsPerSecond` without changing the default pace of other games. With `random: true` and `randomPool: 'research-forage'`, the arcade session snapshots Researcher-unlocked Berries and Apricorns and spawns one pickup at each exact score interval; rewards settle only for verified pickups. Route 30’s hard run uses a rising pace and patterned obstacles, with a separate activity and high score from Joey’s Pewter run.
- Brick Breaker and Snake use the same random repeating-reward contract. Brick Breaker replaces a random destructible brick's Pokémon with a glowing reward icon; the ball must hit that brick before the pickup expires. Snake places rewards at safe open points that Onix must reach with its head. Server replay derives the actual pickups and score from the seeded simulation; submitted collectible counts cannot establish a reward.
- Identify games default to four unique answer choices and can author `settings.optionCount` for a larger pool. The server builds the configured number for the opening and every following round, always includes the target, and caps safely at the available unique options; the client switches six-choice rounds to a responsive three-column layout.
- Paid Run and Flap entries use the shared `currency_owned` criterion with `consume: true`. The server checks and deducts the authored amount only when creating a new session; restoring an active session does not charge again.
- Run and Flap use a shared side-scroller stage shell with full-screen, lazy-loaded Three.js visual layers (forest route for Run, airborne countryside for Flap). The existing flat score/timer/countdown/results and pointer gestures are retained. The authoritative 600×600 simulation still drives the exact 60 Hz motion, jump/double-jump/boost, collisions and reward settlement. The 3D renderers project those same coordinates; legacy 2D sprite/parallax presentation is retained for unavailable or lost WebGL, loading, and reduced-motion clients. Pidgey Training deterministically alternates Pidgey and Spearow based on stable enemy IDs using authored, per-species sprite masks and corresponding locally hosted 3D models; legacy settings without variants keep their original masks. No extra random values are consumed by the visual selection.
- Surf fills a portrait stage with a lazy-loaded Three.js ocean, cloud banks, islands, lighting, shadows, wake and 3D obstacles. `settings.vehicle` chooses Lapras or the original wooden motorboat model (legacy sessions infer the vehicle from the sprite). Existing flat HUD, countdown, drag/keyboard steering, catch choice and results stay unchanged. The 3D renderer projects the authoritative `getSurfCoursePosition` coordinates, including reward bubbles with the existing item/currency/research sprites; the server's hitboxes, ticks, rewards and replay protocol remain untouched. Wild encounter sprites retain their full rarity treatments as perspective-positioned billboards. The original sprite/parallax presentation remains a functional fallback during 3D loading, when WebGL is unavailable or lost, and for reduced-motion users. Existing speed, difficulty, obstacle cadence, finite targets and endless rewards remain configurable.
- Surf Catch mode uses the same deterministic fixed-step server replay as the obstacle course, but spawns a server-seeded batch of 20 weighted Pokemon at the configured interval. The Explore details drawer previews possible encounters, the configured level range, and encounter count using the player's caught/seen visibility. The client can steer around the sprites; a verified collision pauses the run and opens Battle/Capture choices. The unused batch is discarded after a collision, while an untouched, fully passed batch automatically refills without ending the run. Catch mode has no points, obstacles, or item pickups. Variant-aware sprites and a corner Alpha icon are shown in the water; battle and capture actions use the pending server record for species, level, rarity, and Alpha status, then return to Explore after that encounter resolves. The `Kanto Surf Catch Test` entry exercises this mode.

## Underground Mining

- Underground Mining replaces the retired timing-bar Mining game. Mt. Moon, Rock Tunnel's Hidden Chamber, and Brock's Chronicle wall-repair stage use excavation; the Kanto/Test encounter remains available for previewing the rules. The Cerulean Razz Berry harvesting daily, discovery task, and Route 4 discovery roll are removed. Active migrated walls restart in the new ruleset without consuming their entry cost again.
- Each strike and the hidden treasure layout are held by the server. The pickaxe damages the selected cell most and its four neighbours lightly; the hammer damages a wider cross and its diagonals, while building more wall stress. Revealed bedrock blocks excavation and can disturb adjacent rock. Only fully exposed treasures count as found. A wall ends automatically when every treasure is recovered or the wall collapses; there is no early exit control or early-end server action.
- Reusable settings define the grid dimensions, treasure-count range, weighted loot pool, each loot footprint and quantity, bedrock chance, tool stress, and collapse limit. Loot weights are relative per treasure slot, so equal weights provide equal odds. `settings.complete: true` requires every treasure for success and any rewards; collapse awards nothing, including no failure XP. With `complete: false` (also the default when omitted), collapse is a failed run but fully uncovered items and configured encounter rewards are retained per recovered treasure. Complete-mode encounter rewards remain clear-only and are granted once. The test wall explicitly uses `complete: false`, is 13×10, and draws one to four treasures from the 18 standard type gems at equal odds; every gem has a 2×2 footprint.
- The configured treasure count is selected when the wall starts, then every slot is rolled independently from the same weighted `lootPool`; weights are relative odds per slot and the Explore preview normalizes eligible weights to percentages. Entries support fixed quantities or inclusive quantity ranges and server-checked `requirements`. Eligibility is resolved before the count and rolls, and the resulting layout and quantities are saved for resume/retry. `awardLoot: false` makes buried items story objectives without inventory rewards, as used by Brock's Chronicle.
- The Mt. Moon and Rock Tunnel route walls use a 13×10 grid (130 cells), matching the classic wall size, and a 49-point stress limit. With pickaxe/hammer stress at 1/2, that allows 49 pickaxe hits or 25 hammer hits before collapse, matching the original D/P guides. Each configured item has quantity 1 per buried item, regardless of its 2×2 footprint.
- Mt. Moon uses `complete: false` and selects 2–4 treasures per wall. Each slot rolls from one pool: Small Stone 99.3%, Moon Stone 0.1%, Dome Fossil 0.2%, Helix Fossil 0.2%, or Old Amber 0.2%; after Expert Advice, Small Stone is 98.9% and each of Dome and Helix Fossil is 0.4%. Each result is one 2×2 buried item. All spawned items must be fully uncovered to be kept. The original wall retains its Geodude entry cost and Fossil Hunter unlock; each recovered treasure awards 4 Geodude research XP and 50 Explorer XP. After 5 cleared wins on that wall, the `Easier Mining` task unlocks a repeatable copy with no entry cost or Geodude requirement.
- Rock Tunnel uses `complete: false` and selects 2–4 treasures per wall. Each slot rolls Metal Scrap at 49.925%, Small Stone at 49.925%, or Metal Coat at 0.15%; each result is one 2×2 item. The Metal Coat is the evolution item. This makes the chance of at least one Metal Coat about 0.3%–0.6% per wall, depending on the selected treasure count. Each recovered treasure awards 50 Explorer XP and triggers the Rusty Coat crafting-recipe task reward; the Hidden Chamber unlock remains.
- The excavation fills a scenic game screen with a compact treasure HUD and growing wall crack. Six depth-specific tiles make the layer order visible: tan cracked earth, pebbled tan soil, darker cracked earth, one stone, two stones, then a large boulder; solid grey bedrock remains distinct. Compact pickaxe and hammer item sprites use crisp outlines and cel shading, with a small selection marker. Strikes animate the tool, rock chips, and impact flash, while recovered treasures give a short discovery burst. There is no help button, help modal, persistent tool copy, or tool-card frame. Keyboard controls use arrows and Enter/Space for the wall and 1/2 for tool selection; feedback respects reduced motion.
- Each treasure is one sprite scaled across its configured footprint. Revealed cells show matching cropped pieces of that sprite, and a complete find displays one full object. The server supplies crop offsets only after each corresponding cell is exposed, including when a saved wall is resumed. Optional `wallTexture` and `wallTexturePortrait` settings supply the illustrated scene behind the textured wall for landscape and phone compositions.
- Buried loot supports any inventory item and quantity, including fossils and evolution stones. The same item sprites appear on the wall and in recovered-item HUD slots. The encounter's normal completion rewards support the shared reward types; these are separate from buried item loot.
- Collapse and clearing trigger server settlement immediately, then open the result screen as soon as settlement returns without a waiting dialogue. Failed account updates preserve the saved wall and show a retry action. The server clears the activity session only after its transactional settlement succeeds, with receipts preventing duplicate payouts or win/loss records. Action revisions are checked against both saved public and private state, and completion rejects client-supplied scores, reward claims, or unrelated proofs. Reward policy comes from the server's encounter configuration, never the client's completion request.
- The development-only `/ui-test/underground-mining` preview runs the real game client and its result/replay flow against isolated session storage. Its deterministic loot demonstrates a gem, Helix Fossil, and Thunder Stone; it awards no real inventory items. Add `?complete=true` to preview the all-items-required policy.

## Brick Breaker

- Brick Breaker plays directly over its full-background scene with a minimal floating score, lives, wave, and exit HUD. Its three-second start uses the shared circular game countdown. Pointer or touch movement sets the Poké Ball-styled paddle's target; the paddle approaches it at the authored speed. Arrow Left/Right and A/D provide keyboard steering, while tap or Space launches a docked ball.
- Layout rows are authored with `.` for empty cells, `1`–`3` for destructible durability, and `#` for neutral indestructible dividers. Destructible cells use the same rounded-square gradient and inset construction as Match3 tiles and contain a small Pokémon sprite cycled from configurable `brickPokemonIds`; indestructible dividers never show a Pokémon. Settings also control playfield geometry, board spacing, paddle and ball dimensions, acceleration, lives, points, reward lifetime, optional time limits, and endless wave speed increases. Leaving records the current score and collected specimens once, then opens the standard result summary.
- Finite configurations finish when every destructible brick is cleared. Endless configurations rebuild the authored board as a new wave and continue until the player loses every ball. Physics use deterministic fixed ticks with collision substeps. Hidden tabs pause simulation; restoring a tab does not advance an unbounded frame delta.
- Timed reward drops replace a random destructible brick's Pokémon sprite and glow until collected or expired. Hitting that specific brick grants the reward; indestructible dividers and unrelated brick hits do not.

## Onix Snake

- Snake uses continuous movement and rate-limited free steering inside an authored rectangular playfield. All four collision walls are defined by the contrast between the lighter, borderless arena and the darkened surroundings (including behind the HUD and joystick); the exact authored rectangle scales between the HUD and joystick so neither obscures playable space. The simulation dimensions and collision radius are unchanged. A bottom-centred circular joystick sets the heading from the thumb's angle, supporting clockwise and counterclockwise movement; a centre deadzone avoids unstable angles and releasing the joystick continues on the current course. Touching or moving the pointer elsewhere in the scene does not steer. Settings control the starting position and heading, segment spacing, initial and maximum speed, acceleration cadence, turn rate, head/body/pickup radii, an artwork-tuned viewport boundary radius, minimum pickup spawn distance, boundary wrapping, optional circular obstacles, sprite roles, reward lifetime, finite score targets, and endless rewards.
- Arrow keys / WASD aim in screen directions, including diagonal combinations, while retaining the rate-limited turn. The joystick is keyboard-focusable, and Space/Enter releases steering. Held keys and touch input clear on window blur, hidden tabs, and replay. The shared three-second circular countdown starts play automatically; a compact score sits at the top left and the standard round exit control sits at the top right. There is no separate rules panel or Start button.
- The test configuration uses the supplied transparent Onix head, body rock, and tapered tail, converted to AVIF under `public/games/snake/sprites/onix-*.avif`. The head pivots around the face below its horn; the tail pivots at its broad attachment rock and points away from the body. Native aspect ratios are preserved, with a single positioning transform keeping artwork aligned to logical segment centers. Segments follow one another through smooth curves instead of snapping to cells.
- Ordinary mineral food grows Onix and advances the score, rendering the sprite authored by each game configuration directly in the cave without a bubble. Only reward items use the compact Field Research bubble treatment around their own item sprites; they never replace food or grow the body, spawn at safe points clear of Onix and obstacles, expire cleanly, and are collected once by the head. The compact HUD uses raised paper and ink over the cave scene. Finite games finish at `winScore`; endless games continue until Onix hits a boundary, obstacle, or its own trail.

## Fishing
**Headbutt trees:** Route 29 shares the fishing keep-net and capture system but uses a tree shake as the timing cue, not a rod. Tree tables can set their own Pokémon and custom item drops. If no custom item is eligible, the tree rolls one of the Apricorns or berries unlocked by the player’s Researcher level. Water-only global items and secret fishing replacements do not apply.

- All three global rods use equal-weight common and rare item tables; Discarded Rubbish is now rare. Every successful Pokémon capture also has a global 1-in-10 chance to award a Pouch of Materials. The pouch appears under Training → Trainer and opens for 1–5 independently rolled Tier 1 Pokémon materials plus 1–3 independently rolled type gems, allowing mixed bundles.
- A Pokemon stored in the keep net can be selected from the HUD bar to open a confirmation modal and start a normal capture attempt. That Pokemon leaves the keep-net reward snapshot for the attempt; all other stored Pokemon and items follow the existing successful-capture rewards and failure-loss rules.
- Every fishing cast starts at 50% Pokemon and 50% items. Each occupied item/currency slot shifts two percentage points toward Pokemon, while each Pokemon slot shifts two points toward items; bundle quantity does not affect the hook balance.
- Global Pokemon replacements and global item-pool entries can use `keepNetRequirements` to require one or more item quantities in the current net before they are eligible. The global Feebas replacement requires one Drake Scale (`drake-scale-t1`) in the keep net and rolls at 1:32 on any rod; Relicanth remains an ungated 1:512 replacement and keeps priority if both global replacement rolls hit. Global Poke/Great/Ultra Balls require 2/5/8 Broken Ball T1 units in the net. Evolution stones require five occupied slots of the mapped Tier 1 material; bundle quantities cannot replace those slots. These secret Pokemon replacements are runtime-only and do not appear in Explore fishing previews.
- Unique fishing items already held in the keep net are removed from subsequent item rolls, and Alpha item-drop bonuses triple repeatable items without multiplying unique items.
- Keeping ten Cerulean Pool Scales (`cerulean-pool-scale`) enables a 50% global Staryu replacement on any rod.
- Once all eight numbered Golden Scales are owned, global item fishing gains a repeatable `Golden Scale` material (`golden-scale`) using the existing golden-scale sprite with the same weight as every other eligible rare-table entry. Each unnumbered Golden Scale in the net raises the rare-table chance from its 1% base by one percentage point. Keeping five in the net makes a Gold-variant Magikarp a 99% global Pokemon replacement on any rod; it follows standard capture behavior and retains the Gold rarity when caught.
- Fishing results can be netted, taken/caught, or released. The ten-slot keep net shifts each next cast two percentage points toward the opposite hook kind per occupied slot. Each stored Pokemon of the hooked form independently raises Alpha and Shiny odds by 1% (relative), up to 10% at ten matching forms. A successful capture adds Explorer XP equal to the caught Pokemon's level plus 1.1 times the player's Explorer level per stored Pokemon; item slots do not count. Its normal catch Crystal reward remains 1x plus 0.4x per matching form, up to 5x; stored Crystal bundles keep their authored quantities. A full net lets the player replace a slot. Capture success pays the stored item bundles and one species Research XP per stored Pokemon. A failed hook loses one random occupied slot. A failed capture that makes the Pokemon flee, leaving fishing, or taking an item forfeits the net; a failed attempt that leaves the Pokemon nearby preserves the net for another try. Fishing ends after Take or a capture attempt that ends the encounter, and its result screen returns the player to Explore.
- The fishing HUD combines the selected rod sprite with the keep-net slot icons and hides reward multipliers. Pokemon use a normal sprite in the net even when Alpha; the hooked-result overlay appears directly on the fishing scene and still shows Alpha status before capture. Hooked Pokemon actions are Net, Catch, and Release; hooked items are Net, Take, and Release. Hook-result buttons use charcoal labels on raised paper. Net/Take/Release use the catch sprite, Poké Ball, and rod sprite respectively. Taking an item asks the player to Stay or Leave and warns that leaving forfeits the keep net; those choices sit side by side, with Stay on white paper and Leave in charcoal. The fixed Cast/Hook/Try Again action also uses charcoal text on its light paper surface. Leaving claims the hooked item, opens its reward result screen with the item or currency sprite in the header, and ends fishing. Fishing capture results say that a caught Pokemon is admired and released after the net items are collected; a failed capture names the Pokemon and says it escaped with the net contents.
- Successful fishing hooks roll Alpha status before the catch button is shown. Alpha Pokemon display the Alpha icon beside their name on the hooked-result panel, and the same roll carries into the capture encounter.
- If the fishing session expires while a player is away, the next cast clears stale fishing state and returns them to Explore.
- Global item hooks first roll common (99%) or rare (1%, plus 0.3 percentage points per stored unnumbered Golden Scale), then select equally among eligible entries. Common contains all eighteen Tier 1 type materials and Broken Balls in quantities 1–2, separate 100/200 Pokedollar and 25/50 Crystal bundles, and unlocked balls. Rare contains unowned numbered Golden Scales, Discarded Rubbish, the unlocked repeatable Golden Scale, and eligible stones. See `docs/features/fishing.md` for all gates and exact formulas.
- Missed hooks remove one uniformly random occupied keep-net slot, once per cast, including early/late hooks and timeout/recast cleanup. A selected item bundle loses its entire quantity; all other slots remain.
- Global Old, Good, and Super Rod item tables share their contents and weights, retaining their existing 900/850/800ms reaction windows. Bundles occupy one keep-net slot, and unique items held in the net are reserved from duplicate rolls.
- Day/night Pokemon filters use the fishing entry's authored category timezone, matching Explore region time.
- Fishing sessions inherit the Mini Game entry's weather snapshot; Pokemon hooks pass that weather into the reused location-style catch state.
- The fishing play screen is portrait-first and scene-led. Entries can author `settings.scene` with a portrait background, optional landscape background, water style, and waterline; the client adds time-of-day tinting plus subtle water shimmer/ripple overlays.
- Generic item drops use the global Old, Good, and Super Rod pools in `src/data/games/fishing/item-pools.ts`.
- Unique fishing items are removed from the active pool once the player owns them; if a local item pool is exhausted this way, fishing falls back to the available global pool.
- Location `items.entries` are reserved for quest or location-specific override drops.
- Explore fishing details show rod-specific Pokemon previews and only manually authored `items.entries` drops. Global fallback rod item pools stay hidden from reward previews and do not count as unclaimed location collectibles. Secret authored fishing item entries display as secret rewards until found.

## Grid Puzzle: Rock Push variant
- Rock Push renders tile backgrounds separately from moving entities so the player and boulders slide between cells.
- Rock Push object placements resolve shared definitions by stable `objectId`, allowing reusable battle and encounter markers to render and trigger regardless of the registry's internal property names.
- Placed interactive object and prize sprites render at steady opacity without a pulsing animation.
- Players can undo successful movement with the undo control or `Z`; invalid moves play a short bump animation and do not increment move count.
- Boulders that fall into holes are removed after the drop animation and return that cell to the active set's normal floor tile; simple corner deadlocks are highlighted on the boulder as a warning.
- Rock Push boards are fully authored in `settings` with `grid_size`, `playerStart`, `boulders`, `holes`, and `barriers`; there is no automatic puzzle generator.
- Boards can also author `ice` coordinate tiles. A player or boulder that enters ice keeps sliding in that direction until blocked or until it reaches the first non-ice destination tile.
- Boards can author `winTiles` as an alternate success condition. Stepping on a win tile completes the puzzle successfully even if holes remain unfilled.
- Boards can author `teleporters`, including cross-screen teleports through `settings.screens`. A two-way pair is represented by two source teleporter entries targeting each other; a one-way teleporter renders only its source entry and uses the target coordinate as a hidden landing reference.
- Optional `settings.prizes` entries place item rewards on the board. A prize is added to the final reward pool only if the player walks over its cell and then completes the puzzle.
- Optional `settings.screens[*].prizes` entries work like board-level prizes and are validated with screen-scoped ids.
- Board item prizes render as enlarged, borderless sprites so they remain readable without looking like placed objects.
- `settings.invisibleMaze: true` turns authored internal obstacles into contact-revealed props. The architectural outer boundary remains visible, bumping an internal obstacle permanently reveals its 1×1 prop for that attempt, and a `winTiles` exit can complete a maze with no boulders.
- The working `basic-cave`, `grass`, `wooden-interior`, `industrial-power`, `laboratory`, and Sabrina `psychic-quiet-room` sets use 64×64 native artwork on the shared 16×16 logical grid under `public/games/grid-tiles` (2×2 blockers are 128×128). Each provides a common floor, a common-base rare texture/decal, repeated back wall, 1×1 and 2×2 blockers, distinct floor and wall goal/teleporter markers, and full-square tileable ice/hole gameplay tiles. Existing Pokeori boulder and player artwork remains available through the manifests/runtime. Individual roles can still be overridden through explicit sprite settings for bespoke boards; wall goals use `wallGoalSprite` when a scene needs an explicit override, otherwise the palette wall marker.

## Snap
- Standard Snap asks the player to photograph randomly requested Pokemon from `settings.pokemonPool`.
- Target Snap is enabled with `settings.target`. The server generates one random target appearance window in `roundData.snapTargetAppearAtMs`, using `settings.successThreshold` as the visible duration. Snapping the target wins; missing that window or snapping an optional decoy from `settings.pokemonPool` immediately fails. `settings.targetMissMessage` can override the failure text.
- The Legendary Bird special Snap events for Moltres, Zapdos, and Articuno require Explorer level 50 before they can appear.
- Snap result overlays include expedition progress on normal completions and server time-up failures, so expedition steps return through the same result screen before Explore.

## Field Observation
- Field Observation is the core Researcher route game and the third route gameplay pillar alongside Catch and Battle. The server generates a short sprite observation round from `settings.pokemonPool`, then asks one question from the full built-in question set; entries configure only the Pokemon pool, level range, observation time, answer time, and difficulty.
- Kid Mode uses one dedicated question type for every Field Observation: `Who appeared the most?`. The generated round guarantees one unambiguous most-seen Pokemon, and the player answers by tapping a Pokemon sprite tile. A restored non-Kid question is regenerated when a Kid Mode player resumes the activity; Standard Mode keeps the full question set.
- Individual Field Observation Pokemon pool entries can define `requirements`; the server filters locked Pokemon out before generating the observation round.
- Weather requirements are supported on Field Observation entries, Pokemon pool entries, authored item drops, and global Pokemon/item events using the weather snapshot resolved when the research session starts.
- Explore groups Field Observation entries with matching route catch/battle entries, exposing them as a `Study` route action with a magnifying glass icon instead of a standalone Mini Games card.
- The client splits the play surface into an upper observation/question panel and a lower note area. Most rounds use a freehand touch canvas for notes. Count Survey rounds replace the note canvas with Pokemon icon counter buttons; players tap the counters during observation, then submit the count report after the upper panel switches to the answer phase.
- Observation and answer timers support authored ranges (`{ min, max }`). Current authored studies use a 20-second observation phase and a 15-second answer phase.
- Difficulty is `1` through `10` and currently increases spawn density, shorter appearances, and the chance of shiny, size, hidden, movement, or event details that can feed questions. Field Observation shiny sightings are intentionally more common than wild encounter shinies.
- Field Observation can ask gender-detail questions, but only for Pokemon whose source species data has visible gender differences. These include female/male species prompts, female/male count prompts, and male-versus-female majority prompts.
- Each round generates a survey focus: Standard, Count Survey, Material Survey, Berry Survey, Salvage Survey, Swarm Survey, or Rare Trace. The focus changes spawn pressure, active drop weighting, and/or the note input mode without creating separate authored game entries.
- The correct answer, Count Survey expected counts, dynamic reward subjects, and active drop reward payloads stay in private Redis state. Public `roundData` contains spawn playback data, answer option ids, survey focus, visible count-button Pokemon, and visible collectible drop timing/position data only.
- Reward subjects now include every unique Pokemon form that appeared during the observation phase.
- Observation (including Count) and 360 Investigation pre-roll tappable bubbles at round start. At Researcher 1/22/39 there are 2/3/4 typed material finds, each with a 5% chance to become a same-type gem instead. A shared, requirement-gated global table is drawn with replacement 0–1/0–2/0–3 times at the same levels, with uniform counts. Locked rows are excluded and the remaining weights are normalised. Fully eligible base weights: Broken Poké Ball 43.3, Journal Page 18, Volume 6, Archive 0.5, Compendium 0.2, Escape Rope 5, Razz Berry 6 (Researcher 14), Repel 5 (Explorer 20), Neutral Stone 4 (Researcher 25 and A Craftsman's Secret), Pouches of Apricorns and Materials 3 each (Researcher 31), and Research Kit 6 (Researcher 35). Companion item event bonuses only boost weights other than the Broken Poké Ball, not the number of draws.
- One guaranteed Apricorn find becomes two at Researcher 36. One healing berry at 16 becomes two draws from a combined healing/EV-reducing table at 42, with every eligible berry equally likely on each draw. Eggs, species drops, and route-authored `settings.itemDrops` remain outside the global cap. Every collectible gets a fresh random ID for the round. The client submits tapped IDs and elapsed times on completion; the server derives rewards from the current round's private Redis drop list.
- Collectible taps immediately pop the item sprite and update the gathered count on the client without a server action per item. Completion writes the verified drop IDs into the Redis round state before reward settlement.
- Successful completions grant one generated Researching XP reward, Pokemon Research XP, and tapped active drops. Failed reports now have a 70% chance to lose gathered items, leaving a 30% chance to keep them, including for a collected Research Kit. Field Observation no longer grants direct currency.
- Field Observation Researching XP uses `20 + 2 * (contentLevel - 1)` with the Researcher 1.45 modifier. Content level is the rounded average level of reward subjects, or the midpoint of `settings.levelRange` when no subjects exist. Reward subjects also average their Pokemon base-experience modifiers around baseline 160, capped to a 15% decrease or increase. Gathered items add +2.5% XP each, capped at +25%. Difficulty does not affect XP. Failed reports grant 40% Researching XP only if the player submitted a guess and use the same base-experience and gathered-item modifiers. Failed reports still award tapped active drops unless the 70% loss roll triggers the gathered-items failure message.
- Active companion abilities can modify Field Observation through the shared data-driven ability effect system. Current supported research-facing hooks cover observation/answer timer deltas, generated Researching XP multipliers, Pokemon Research XP multipliers, extra active item drops, and protection against losing gathered drops on failed reports.
- Each observed reward subject gains Pokemon Research XP: base 1 at Researcher 1, 2 at Researcher 18, 3 at Researcher 50, 4 at Researcher 70, and 5 at Researcher 100, with a 20% per-subject chance to gain +1 above the base tier.
- Successful Mini Games and Field Research studies grant the active partner Pokemon 3 Pokemon Research XP where the activity supports that reward.

## TCG Battle

- TCG Battle uses a server-authoritative shared-energy board format rather than reproducing the full physical card game. Attacks may damage active or supported bench targets, switch cards, gain or discard shared energy, apply temporary control/protection/type effects, place supported markers, or copy another attack. Deck, hand, prize-card, discard-pile, Trainer-card, and evolution-only instructions are intentionally outside the engine.
- Paid PVE encounters can define an entry fee in their settings. Explore displays the fee, while the server charges it transactionally after validating both decks and ties the idempotency receipt to the parent activity session so retries cannot double-charge.
- Base-series compatibility is audited across all 406 Pokemon cards in `base1` through `base5` plus `basep`. The classic text interpreter supports every mechanics-compatible attack in those sets; 31 occurrences across 19 wholly off-model attack names remain filtered, leaving only four cards with no legal attack (`base3-3`, `base3-18`, `basep-31`, and `basep-35`).
- Attacks that need a target, switch, attack, energy amount, or type selection open a night-styled choice drawer for the player. The server validates every submitted choice against current battle state, while opponent choices are generated server-side.
- Dynamic coin attacks roll the number of coins required by current state. Until-tails attacks use a 20-flip safety cap so malformed or adversarial state cannot create an unbounded resolution.

## Pachinko
- Pachinko is a physics-result cost/reward game. Matter.js resolves whether each ball lands in an authored slot or misses, while server actions own currency deduction, reward granting, stats, session totals, rate limits, locks, and duplicate round protection.
- Pachinko, Prize Wheel, and Slots show the current balance and play cost in a centered top HUD, with prize details on a gift icon at the upper left beside the exit control. Pachinko shows the won item or currency icon in its live result message and omits toast notifications and session spent/prize totals. Slots reports wins, misses, and spin errors in a message bar below the reels without toast notifications.
- UFO Catcher reports caught, slipped, and missed prizes in its inline result area; action errors also appear there, without toast notifications.
- Starting a different mini-game replaces the prior active game session instead of restoring its encounter. If the previous activity is Prize Wheel, any pending paid spin is settled before switching.
- Pachinko physics always run in the authored board coordinate space; CSS scales only the rendered canvas. Arrow positions are clamped inside the physical walls, slot sensors sit behind their rails so a grazing ball cannot claim a prize, and any ball still unsettled after 30 seconds is recorded as a miss. These rules keep odds and settlement behavior stable across viewport sizes.
- Celadon lists one `Rocket Pachinko` Grid Adventure in place of the separate low- and high-stakes entries. It starts with twelve standard cabinets; after `high-roller`, the same Explore entry becomes a two-room arcade with twelve green high-stakes cabinets behind the middle door. The bottom-center floor mat exits the standard room and returns from the High Stakes Room. Each cabinet has its own stable bucket positions shifted by at most three units, widths varied by at most two units, and token payouts varied by up to 8%. High-stakes cabinets retain the same per-cabinet bucket layout and pay five times their standard payouts for a fivefold wager. A bonus hit replaces the original outcome with five simultaneous fan-spread balls for the same single-drop cost; bonus slots are temporarily removed to prevent retriggers, then every ball's result is settled atomically after all five resolve. The board has no diagonal guides or decorative bucket overlays.
- Each paid round carries one idempotency id. Normal rounds submit one prize-slot or miss outcome; bonus rounds submit the triggering bonus-slot id plus exactly five prize-slot or miss outcomes. The server validates the authored slots, deducts one stake, aggregates all payouts, records one win or loss, and returns one session summary.
- Boards are authored through `settings.board` with dimensions, pegs, buckets, optional obstacles, bouncer pegs, bucket labels, bucket colors, and bucket rewards. Validation requires bucket ids to be unique and pegs/buckets to fit inside the board.

## Grid Puzzle: Voltorb variant
- Voltorb Grid entries are authored through `settings.gridSize`, `playerStart`, `exit`, optional `walls`, optional `debris`, `voltorbs`, optional `protectedPokemon`, `requiredCleared`, `timeLimit`, `maxMoves`, optional `maxDischarges`, and a shared `tilePaletteId`.
- Players move around a tile board and shove Voltorb one tile at a time. The Discharge action fires a cross-shaped blast from the first authored Voltorb only; other Voltorb explode only when that blast chain touches them.
- Exploded Voltorb disappear after the blast resolves, so multi-Voltorb layouts can require building a chain before pressing Discharge.
- Blasts stop at walls and protected Pokemon, and clear the first debris tile in each direction. Protected Pokemon can be pushed, block pushed Voltorb, remain on the board, and fail the puzzle if caught in any blast. Standing in any blast fails the puzzle. The exit is blocked until the authored debris goal is met.

## Diglett Tunnel Tap
- Diglett Tunnel Tap entries are authored through `settings.gridSize`, `targetScore`, `timeLimit`, `spawnIntervalMs`, `visibleMs`, optional scoring values, and optional lives.
- Diglett and the configured hazard (Onix in Whack-a-Diglett, Dugtrio by default) animate up from textured tunnel holes, with the shared score, heart and timer controls and additional vertical clearance for tall hazards. Diglett increase score, while hazards remove score and lives. The game succeeds when the target score is reached before time or lives run out. The playfield uses touch-down input, immediate mallet feedback and server-confirmed points/lives; empty holes animate locally without a request or a penalty. The countdown and visible spawn window use the authoritative round, and fresh unplayed snapshots skip duplicate startup restoration. Existing scoring, timing and rewards are unchanged. The default 3D cave presentation uses the same hole identities, hit timing, health and score, a colourful toy rubber mallet, and upright head-only Onix hazards; the original 2D playfield remains a fallback.

## Magnemite Circuit
- Rock Smash is an untimed boulder-tapping game. Each round picks 15–35 taps; three stages of widening fractures show progress without a timer or counter. A successful break starts one catch encounter, but does not advance the counter or pay rewards. A successful catch records the win before settling configured drops and the one-time Break Through reward through the normal capture reward flow. In Dark Cave’s Crumbling Wall, each successful catch independently rolls a 5% chance for one shard of each colour (Red, Blue, Green and Yellow). Previously credited wins are retained. Replaying from the catch result opens a new boulder.
- Magnemite Circuit entries are authored through `settings.gridSize`, `source`, `targets`, `tiles`, optional `timeLimit`, and optional `maxRotations`. Existing connectivity-only entries remain supported.
- Charge-balanced layouts add `settings.charge.sources` (including the primary source), `absorbers` and `hazards`; each source and absorber supplies or removes a positive integer `charge`, and each target specifies a positive demand as `charge`. A device occupies its own authored tile. Sources and targets must balance in each separate powered network; only connected absorbers count. Every generator and target must belong to a balanced network. The UI shows current supply/demand, green balanced wires, amber/orange mismatches and red hazard tiles.
- Tiles are `straight`, `corner`, `tee`, or `cross`, with authored starting rotations and optional locks. Reciprocal ports join networks. A hazard receiving any positive-source connection ends the round immediately, even if the circuit is underpowered. Over/under-supply alone is recoverable. The server replays every rotation and rejects proofs that ever energise a hazard, exceed the move budget, rotate a locked tile or continue after success.
- The Kanto Test and Surge Chronicle boards use two generators, three targets and alternate absorber branches. The Chronicle adds a second hazard and a separate absorber on the upper network. The existing IDs, unlocks and rewards are unchanged. Solver-backed tests verify the safe rotation order, charge budgets and that the wrong absorber prevents a win.

## Grid Puzzle: Echo Map variant
- Rock Tunnel Echo Map entries are authored through `settings.gridSize`, `playerStart`, `exit`, `walls`, optional `holes`, optional `timeLimit`, optional `maxMoves`, opening echo reveal timing, and a shared `tilePaletteId`.
- Optional `settings.light: true` keeps the eight tiles around the player half lit after the opening Flash, including diagonals, hazards and walls. Omit the flag or set it to false for the original visibility rules.
- The maze reveals once at the start, then goes dark except for the tile under the player. Hole tiles are shown during the opening echo and instantly fail the run when stepped on.

## Art Academy
- Keyboard instructions are retained as a screen-reader description of the canvas, without a visible help line. Arrow/Space drawing controls remain supported.
- Art Academy entries require `settings.formId`, `timeLimit`, and a 30–100 `successThreshold`; `paletteSize` is optional and defaults to 12 representative opaque HOME-sprite colours.
- The reference plate and freehand drawing board share a visual 3×3 guide overlay. The guides help with proportion but do not limit the player to cells.
- At session start, the server normalizes the normal bundled HOME sprite to a fixed 64×64 transparent raster and builds the round palette. The same indexed reference grid is sent with the already-visible reference artwork for live scoring and retained privately in Redis for authoritative completion scoring, eliminating browser-versus-server image-resampling differences. The client submits an indexed 64×64 version of its canvas, and the server scores exact palette matches only at reference-sprite pixels; paint outside the sprite is ignored.
- `art-academy-test` is a no-requirement Kanto Test entry using Pikachu, a three-minute timer, an 8-colour palette, and a 50% passing threshold. The player sees a live similarity preview until the final 30 seconds, when it is hidden, and can submit at any time.

## Prize Wheel
- Prize Wheel entries can require an authored currency cost before a spin starts. The Viridian Pokemon Center Wheel spends 2 League Tickets and allows five spins per UTC calendar day. Prize slots can preserve fixed odds while grouped outcomes divide a shared category weight; Explore modals show the ticket cost and currently eligible prize odds. Its four regular categories share the odds remaining after fixed-chance prizes. Badge requirements upgrade ball and healing rewards and raise quantities for the full bundle of all 18 base materials; Apricorn outcomes award three of every Apricorn unlocked by Researching level. Researching 32 and `day-care-egg-program` unlock a 2% normal Egg and a 1-in-2,000 Shiny Egg. Each Kanto badge unlocks a corresponding 0.5% premium item.
- Chansey wheel faces show reward icons without printed segment labels; reward names remain in the Prizes modal and assistive text. Its rare gold prize slices are spaced throughout the wheel, and the Shiny Egg uses the shiny egg treatment in both the wheel and prize list. Non-Chansey prize wheels retain their authored face labels.
- Celadon's standard Rocket Prize Wheel costs 25 Fun Tokens and gives no prize at 66.49%, 25 Fun Tokens at 18%, 100 at 10%, 200 at 5%, one Rocket Scratch Card at 0.5%, and a 50,000-token Ultra Jackpot at 0.01% (1 in 10,000). Its 125-token High Stakes counterpart keeps the same odds while multiplying every prize by five: 125/500/1,000 tokens, five cards, or a 250,000-token Ultra Jackpot. Valuing cards at their authored 100-token shop price gives both wheels exactly 120% long-run RTP; ordinary token outcomes return 98%. The prize modal preserves enough decimal precision to show ultra-rare odds rather than rounding them to zero. The leave action remains server-backed and idempotent.

## Celadon Game Corner balance

- Standard Rocket Slots cost 5 Fun Tokens and retain a 40% total win rate. Their common 5/15/50-token lines return 95.8%; the 100-token Porygon line and 1-in-1,000 1,100-token jackpot bring full RTP to 119.8%. High Stakes costs and every payout are exactly five times larger, including its 5,500-token jackpot, so it has the same odds and RTP. Every payline supplies a human-readable token reward label for both the prize table and win toast.
- Slot win feedback uses the message `Congrats you won, {prize}` in a charcoal label with white text and no icon. It stays in a reserved area below the reels so the machine does not shift.
- Explore lists one `Rocket Slots` Grid Adventure in place of the standalone low- and high-stakes slot games. Before `high-roller`, it opens the existing low-stakes room. After that task, the same Explore entry is replaced by a two-room adventure: the arcade's center back-wall door opens into the High Stakes Room, and a themed bottom-center floor mat exits the arcade. A matching mat in the High Stakes Room returns to the arcade. Both rooms have twelve interactive machines, and the High Stakes Room uses the existing green machine sprite. Each machine keeps a stable per-run 20–55% win rate weighted toward 35%; wagers and prize tables remain 5 tokens for standard play and 25 tokens with five-times payouts for High Stakes. Linked slot sessions stay hidden from the Explore list. Other Celadon chance games continue to use their game-specific Pokemon icons in Explore, with evolved variants distinguishing their High Stakes versions. Match 3 reward rules are unchanged by the chance-game balance pass.
- A 100-token Rocket Scratch Card always pays something: 25% awards three Rocket Balls, 60% awards 50 Fun Tokens, 5% awards 250, 3% awards 500, 1% awards 1,000, 3% awards a Nugget, and three separate 1% outcomes unlock the Gambler icon, Gambler title, or Game Corner background. The scratch-card modal removes the separate Reveal card control; after scratching, Claim Prize appears as an overlay on the card artwork.

## Battle Bets

- Battle Bets is a custom High Stakes Room mini-game session under `battle-bets:{userId}` rather than the generic `game:{userId}` completion runtime. Its unlock task and matchup initialization are free. The Redis session exists only to recover the current inspection, wager battle, or terminal result; completed games never carry a pot or matchup forward.
- Each side is an independently generated Rocket Grunt F/M team of three Shadow Pokemon. Team selection follows the VS Seeker pool and scaling rules, including seen non-Legendary/non-Mythical forms, badge-scaled levels, Advanced AI, held-berry chance, and an independent trainer healing-item chance.
- Match odds come from 200 server-side headless battles using the normal battle turn engine. Initialization previews at most two candidate matchups with eight battles each, selects an in-band sampled win rate when available (otherwise the rate closest to 50%), and returns the teams before final pricing finishes. The client shows the matchup immediately, labels odds as calculating, and keeps wagers disabled while a separate authenticated server action completes the remaining simulations. Once all 200 battles finish, the server constrains the female team's estimated win chance to the overlap of the configured minimum/maximum band for both teams, then derives the male chance as its complement. This keeps both sides bettable when a finite sample records only one winner. Decimal odds use `(1 - 0.05) / selectedProbability`; odds display to two decimals, while payouts use full precision and `floor(stake × decimalOdds)`. The preview bounds startup simulation work to 16 battles even on the weaker production host.
- Selecting a side opens a whole-token stake dialog with a minimum of 1 and a maximum of the fresh server-verified Fun Token balance. Placing the wager deducts the stake exactly once and orients the backed team as the battle's player side. The server then chooses both Advanced AI actions and resolves one shared-engine turn per request; the client waits for `useBattleManager` to finish the normal animation queue before requesting the next turn.
- A player-side win credits the gross payout, including the returned stake, and exposes it through the standard Fun Token reward summary. A player-side loss credits zero. Both outcomes use the shared result screen with Return to Explore and Play Again; replay creates a new matchup without carrying state. Wager, turn, settlement, and result-clear transitions use rate limits, per-user locks, session IDs, and idempotent result keys.
- Headless wager battles keep normal battle persistence disabled, so they do not grant Pokemon XP, battle rewards, KO credit, friendship changes, or held-item inventory changes. Terminal settlement separately records exactly one `gameResults` win or loss for normal mini-game statistics. Winning wagers also emit `game_win` daily activity for Battle Bets inside the payout transaction, so generated daily tasks advance once; losses do not advance them.
## Coin Pusher

Coin Pusher uses a server-owned, fixed-step two-shelf physics board. The 3D cabinet predicts six-tick physics windows locally at a fixed 36 Hz using a dedicated browser worker; Three.js interpolates at the display rate. The browser batches normalized drop inputs and idle windows roughly every 1.3–2 seconds and reconciles with the server checkpoint. Only server-side physics, private prize randomness and transactional economy receipts can award payouts; speculative motion does not issue rewards. Requests are revision-locked, rate-limited, and bounded by server elapsed time. The pusher leaves substantially more room for overlapping upper-shelf coins at full retraction, travels a shorter stroke, and the lower deck has a shallow physical brass ramp at the front payout edge. Each paid drop is aimed by the player; coins and item bubbles can fall from the upper shelf to the lower shelf, enter the front payout chute, or be lost at the sides. Settings define the drop cost, coin payout currency and amount, weighted bubble prize pool, replenishment probability, and bubble limit. Board coins have bronze, silver, and gold denominations with independently configured values and spawn weights; inserted coins are bronze. Their rendered sizes and collision radii match. A new visit starts from the same board layout. The Kanto/Test machine uses Fun Tokens, with values of 1/10/25 for bronze/silver/gold. Its weighted bubble pool gives x3 of any base Pokemon material as common prizes, two Team Rocket Booster Packs as rare prizes, and one Shiny Koban as an ultra-rare prize. The standard Celadon Game Plaza machine uses equal common weights for those materials, booster packs, and Koban. Its High Stakes counterpart costs and pays ten times as many Fun Tokens, with bubbles awarding x10 materials, x5 booster packs, rare elemental stones, and very rare Up-Grade or Dubious Disc; Koban is exclusive to the standard machine.

Paid advances and payouts settle as transactional economy actions. The receipt contains the resulting authoritative board and rewards so a lost response or interrupted Redis write can be recovered without paying twice; idle advances with no payout update only the session. Legacy clients can still receive sampled server playback. The board is stored in the game session, and Grid Adventure-only machines use the normal object guard. A visit ends through the normal activity completion flow.

Playback prepares only one short predicted window ahead, with the shelf and coins driven by the same simulated tick. The next local drop starts without waiting on a request; server checkpoints rebase later unconfirmed inputs and correct any discrepancy in the next interpolated window. The cabinet uses 3D rigid-body collision, stacking and tumbling. New prize capsules are spawned only by the server. Leaving merges item prizes from confirmed drop receipts with the accumulated server summary and total spend, then displays them in the shared results screen with the standard door icon.
Rocket Slots winning spins complete matching daily game-win objectives immediately. Slots are eligible as a daily game source, and ending a session does not count the same result again.
