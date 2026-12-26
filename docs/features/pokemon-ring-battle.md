# Pokémon Ring Battle (prototype)

A turn-based simultaneous-launch sumo arena. Each side starts with a configured team of 1–4 Pokémon (practice is 3v3). Select one surviving Pokémon and optionally its native attack type, pull backwards and release; the CPU has already committed to a shot independently of the player's choice. Both bodies launch on the same physics tick. Every body is solid, including allies. A missed high-power launch can carry the attacker out. A Pokémon is eliminated when its centre crosses the circular boundary. No HP, moves, PP or actual Box mutations are involved.

## Authoring

`RingBattleSettings` in `src/data/games/ring-battle/types.ts`:
- `player`, `opponent`: 1–4 authored form IDs each, standard Grid Pokémon rarity/appearance and optional exact spawn positions in a 360×360 arena. In the prototype teams are loaned; there is no inventory selection or consumption.
- `arenaRadius`: 100–152; `surface`: stone, grass or wood. Spawns must be entirely inside the initial ring and cannot overlap.
- `friction`: 100–250 logical units/s², `launchSpeed`: 180–300 units/s at full power before mass adjustment. Physical mass derives from the Pokémon's weight with a bounded logarithmic curve (0.85–1.45); heavier Pokémon slide less far when launched but are harder to push. Size is likewise capped.
- `typeInfluence`: 0–0.5; type math uses the shared chart against both defender types. At 0.35, super-effective knockback is 1.35×, resisted and immune knockback 0.65× (a physical collision never becomes intangible). 4× and ¼× are compressed to the same caps. Only a directly launched body driving into a rival can apply this modifier, once per opponent per launch. Friendly and chain collisions transfer ordinary momentum.
- `cpuDifficulty`: 1–3. Seeded tactical candidate selection scores board control and ring-outs on the previous settled board, using different angle/power error and strategy noise. It has no access to the human's pending shot.
- `shrinkAfter`, `shrinkPerTurn`, `minimumRadius`: shrink between launches, not during movement. Pokémon outside the new boundary are eliminated simultaneously. `maxTurns`: 5–40; last team remaining wins, both out is a draw; at cap, most remaining Pokémon wins, equal count draws. No per-turn wall-clock countdown in the prototype.
- Ordinary game completion rewards can be configured for authored non-Test encounters. The Kanto → Test practice has no item, currency, XP or daily credit rewards. It is repeatable, fixed loaned teams. Stats are saved for the practice game itself.

## Runtime & validation

Fixed 120 Hz deterministic physics, stable contact order, bounded movement and maximum 600 ticks per shot. Type multiplier is clamped and applies once per directly launched rival contact. The browser renders actual deterministic snapshots; collision geometry and UI share one 360×360 logical space. Touch, mouse and keyboard inputs supported. Aiming while holding shows power, a no-contact travel guide and predicted type multiplier for the first intersected rival; this is an estimate, not a guarantee because both teams move. Drag anywhere on the board after selecting a Pokémon, so aiming away from an edge is possible. Arrow keys set direction, +/- adjust power, Enter launches.

Server freezes the authored roster/rules, seed and start time when a match starts. Proof contains only quantized player shots; replay independently computes the CPU and physics, rejects illegal commands, wrong sessions, early or contradictory claims, and derives the terminal result. Session storage holds committed shots for reload recovery. Server regular completion lock/idempotency and expiry apply. Future player-owned-team or real-time PvP modes need explicit roster validation and hidden server-side simultaneous commitment; do not treat the client CPU prototype as a PvP protocol.

## Initial tuning and tests

Practice: Charmander, Squirtle, Bulbasaur versus Oddish, Growlithe, Poliwag; 148 radius, 280 speed, 128 friction, 35% type influence, CPU difficulty 1. Shrinks seven units a round after six, to 65 minimum. Simulating 40 seeds at the final tuning: a closest-target 85% aimed strategy won 31, lost 8, drew 1; a full-power target strategy won 22, lost 17, drew 1. The more thoughtful player proxy has a meaningful advantage, and full power is not always optimal. These are synthetic policies, not a human win-rate claim.

Unit tests cover legal configuration, simultaneous movement, chart effect, self ring-out, weight, friendly fire, draw, deterministic CPU, bounded termination and server replay. Browser tests cover mobile aiming, actual simultaneous movement, type selection, small-screen results and restart, and Chromium touch/cancellation.
