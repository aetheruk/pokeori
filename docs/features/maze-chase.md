# Maze Chase
A reusable real-time grid maze in which players control their trainer and avoid roaming Pokémon. The Kanto → Test **Gem Chase** is a repeatable, reward-free test encounter: 11×11 cave, 14 gems, two lives, 45 seconds, Rattata pursuer, Zubat ambusher, one seven-second Repel, and a locked exit that opens when all gems have been collected.

## Authoring
A `maze-chase` entry sets its activity duration with `settings.timeLimit` and its rules in `settings.mazeChase`.
- Rectangular 5–15 cell maps use `#` walls and `.` traversable floor with an existing tile palette. Specify player spawn, initial facing and movement ticks per cell.
- Collectibles have individual positions and local sprites, a required count, and HUD sprite. Choose collect-only, exit-after-collection, or timed survival. Exit, paired player tunnels and collectibles/power-ups must be accessible from spawn, with unique placements.
- Any registered form can be an enemy; optional appearance override, shiny/female forms, movement speed, and chase, two-cell ambush, waypoint patrol or seeded wandering behaviour. Enemies use shortest traversable paths; player tunnels do not teleport enemies.
- Lives and collision response (lose one life with respawn/grace, or instant loss) are configurable. Collected items persist after a hit.
- Place one-use Repel, freeze or speed power-ups with sprites and durations in 100ms ticks. Repel reverses pursuit and disables contact damage while active.
- Reward, completion, replay, and visibility gates use ordinary authored game entry settings. Test collectibles are objectives, not inventory awards.

## Runtime and proof
The player taps a direction, buffers turns at junctions, and continues until blocked; swipe and keyboard are also supported. A shared 100ms fixed-tick simulator resolves motion, collisions, AI, power effects and objectives. The client saves a compact direction transcript in account/session-scoped session storage and resumes it after a refresh. Server settlement binds the proof to the active Redis round and replays every tick using its server-issued seed; premature, invalid or post-terminal transcripts and client-asserted scores are rejected. Session lifetime allows interrupted play; run duration is fixed simulation time and cannot exceed real elapsed time when settling. Standard result settlement/retry and replay apply.

## Endless mode

Kanto → Test also offers **Gem Chase (Endless)**, with eight initial gems and no ladder or countdown. A collected gem is replaced after five ticks (0.5 seconds) on a reachable unoccupied tile, selected deterministically from the server seed. The score is the cumulative gem count; the HUD displays it alongside the personal best. The ordinary result screen reports the final verified score, even if the trainer runs out of lives. An optional `mazeChase.endless.targetScore` clears the level immediately on collecting that many gems, without requiring an exit; normal configured completion rewards apply only on a verified target clear. Set `objective: 'endless'`, `requiredCollectibles: 0`, no exit, and `endless: { respawnTicks: 5, targetScore: 25 /* optional */, spawnSprites: [...] /* optional */ }`. The initial gem list controls the number of simultaneous collectible slots, with replacements using its sprite pool unless overridden. Power-ups and enemies retain their configured behaviours. The existing session guard limits the simulation to at most 30 minutes (`timeLimit: 1800`), not a countdown in endless play. A replayed terminal score, never a client assertion, updates the existing per-encounter personal high score whether the target was cleared or the player ran out of lives. Finite collect, exit and survival objectives are unchanged.

Static floor, rocks and rotated perimeter walls are composed once at the palette’s native tile resolution on a single canvas, then scaled together. This prevents hairline gaps from fractional-pixel transforms on mobile. The original CSS tile layer remains as a loading/render-failure fallback; actors, pickups and game rules are unchanged.

### Pokémon appearance

Enemy configurations accept the same authored rarity ID, legacy shiny/shadow/radiant flags, female and Alpha appearance as other grid Pokémon. The shared sprite renderer crops the correct moving sheet frame for rarity filters/overlays and uses the native shiny sheet (or the true bundled shiny front sprite if no sheet exists). These are cosmetic only; speed, collision and pursuit behavior remain explicitly authored.

Both finite and endless Maze encounters can also author `settings.scoreRewards` (fixed milestones and recurring score thresholds) independent of normal completion rewards. These are banked from the verified terminal score, even when the run ends in a loss. See [Survival's reward authoring](pokemon-survival.md#completion-score-rewards-and-companion-training) for the shared companion EV reward syntax. No Test rewards are changed.
