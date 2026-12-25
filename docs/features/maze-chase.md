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
