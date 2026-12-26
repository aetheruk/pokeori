# Survival V4 builds

V4 is opt-in, frozen in the server round. A V1–V3 run still uses its original rank keys, two-branch evolution, draft order and RNG consumption. V4 never changes a Pokémon's persistent learned moves, PP, stats or other gameplay. Every ordinary draft retains two choices from the proven V3 sampler, including its guaranteed earned synergy slot, and offers one new move, move investment, or earned rare transformation. The usual pause and reroll controls apply. Choices and rerolls still use the same deterministic input proof.

## Native evolutions

Each type now has four different patterns (72 choices). The existing A and B paths and descriptions are unchanged; C and D are below. Specialise for stronger effects, or combine with the other path in the chosen pair (A/B, C/D) at reduced strength. Primary attack retains native type and weaknesses.

| Native type | Third option | Fourth option |
| --- | --- | --- |
| Normal | Double-Edge Guard (ward) | Hyper Voice (nova) |
| Fighting | Close Combat (nova) | Reversal (execute) |
| Flying | Hurricane (pull) | Air Cutter (volley) |
| Poison | Venom Drench (nova) | Venoshock (execute) |
| Ground | Sand Tomb (field) | Mud Shot (volley) |
| Rock | Stone Edge (pierce) | Rock Barrier (ward) |
| Bug | Fury Cutter (pierce) | Silver Wind (orbit) |
| Ghost | Shadow Ball (volley) | Destiny Bond (execute) |
| Steel | Flash Cannon (volley) | Gyro Ball (orbit) |
| Fire | Flame Wheel (orbit) | Heat Wave (nova) |
| Water | Surf (nova) | Hydro Cannon (volley) |
| Grass | Petal Blizzard (nova) | Power Whip (pierce) |
| Electric | Volt Tackle (trail) | Thunder Wave (nova) |
| Psychic | Psyshock (field) | Future Sight (execute) |
| Ice | Ice Beam (pierce) | Avalanche (nova) |
| Dragon | Draco Meteor (field) | Dragon Dance (orbit) |
| Dark | Dark Pulse (nova) | Snarl (volley) |
| Fairy | Moonblast (volley) | Misty Terrain (field) |

## Auxiliary moves

V4 can set `auxiliarySlots` to 0–4 (default three). New slots become available at attained levels 2, 5, 8 and 13; filling every unlocked slot means only existing moves can be upgraded until another slot opens, so the player must commit rather than collect everything. All companions can learn any auxiliary type, and dual-type Affinity remains separate. These moves fire automatically on independent stable, staggered cooldowns and use type effectiveness. They never fire as a result of picking a card or skipping a cooldown, and do not require a target for healing. No extra inputs, server RNG, or persistent items are introduced.

| Move | Effect | Base cooldown |
| --- | --- | ---: |
| Swift | Homing volley to multiple targets | 2.8s |
| Aura Sphere | Focused piercing corridor | 3.0s |
| Air Slash | Broad gust corridor | 2.6s |
| Sludge Bomb | Lingering poisonous area | 3.4s |
| Earth Power | Nearby nova | 3.1s |
| Rock Tomb | Falling-rock field | 3.5s |
| Attack Order | Temporary Combee summon deals periodic zone damage | 4.8s |
| Shadow Ball | Wounded-target execution | 2.6s |
| Iron Defence | Ward against next hit | 4.6s |
| Will-O-Wisp | Lingering burning field | 3.0s |
| Whirlpool | Gather non-Alpha targets with a vortex | 3.6s |
| Synthesis | Restore HP while wounded | 5.5s |
| Thunderbolt | Chain to several nearby targets | 2.9s |
| Psychic | Gather non-Alpha targets with a gravity pull | 3.2s |
| Ice Beam | Piercing corridor with Ice slow | 3.3s |
| Draco Meteor | Strong nearby nova | 3.9s |
| Night Daze | Wounded-target execution | 2.9s |
| Moonlight | Restore HP and strike nearby opponents while wounded | 6.2s |

Each move has its own five-rank progression. Rank 1 learns the move. Rank 2 increases power by 25%, or grants +2 healing/0.2 seconds of ward. Rank 3 increases range/radius by 22% (or another +2 healing/0.2s ward). Rank 4 reduces its cooldown by 20%. Rank 5 unlocks the move's signature mastery: volleys hit three additional targets; pierce corridors widen; novas extend a further 0.6 tiles and hit more foes; fields linger 1.6s longer; summons last two more seconds; wards last longer; healing restores 5 more HP; executions trigger at 65% instead of half HP; pulls reach farther, gather more foes and move them more strongly. Per-cast target limits and staggered cooldowns prevent run-away complexity with dense enemy populations.

## Rare build transformations

These are one-time choices, unlocked by earned ranks and character levels. They change how combat works rather than just raising stats.

| Transformation | Unlock | Effect |
| --- | --- | --- |
| Split Spectrum | Level 10, Power II + Echo I | Primary attacks branch to two additional nearby enemies at 40% power, excluding original targets |
| Chain Burst | Level 10, Power II + Reach II | Enemy defeats erupt into small bursts; one additional generation of chains, max three sources and four hits/source/generation |
| Prism Shield | Level 10, Guard II + Barrier I | Separate shield absorbs 18 incoming damage every five seconds |
| Substitute Ally | Level 10, Vitality I + Reach I | Summon Ditto at a nearby enemy every five seconds, lasting 3.5 seconds and dealing periodic area damage |
| Move Overdrive | Level 9, two learned auxiliary moves | All auxiliary cooldowns recharge 18% faster, independently of native attacks |

The status and attack summaries are derived from confirmed ranks. Replay validation still checks the exact offered upgrade, not an arbitrary client-submitted build. Test via `bun test tests/survival-v4-builds.test.ts tests/survival-upgrades.test.ts tests/survival-performance.test.ts`; the V4 suite covers all 72 paths, 18 taught moves, rank/slot gates, deterministic drafts, capped chain and splitting targets, truthful summary, actual engine damage/summoning, a verified terminal V4 replay and rejection of unoffered choices. The V3 suite and dense-wave golden hash cover prior compatibility.

The final result card uses the centred portrait of the Pokémon captured in the round snapshot, with its appearance and level, rather than a generic build title. All confirmed move and upgrade ranks are retained below. The native move uses a charcoal chip and typed TM art, with white auxiliary and perk chips and no generic glyphs.
