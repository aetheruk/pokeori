# Pokémon Survival V3: Alpha boss catalogue

The engine uses the same data-driven planner for 25 Alpha bosses. Each profile
selects an authored Pokémon form, native attack type, movement behavior and two
multi-attack sequences. All 18 types are represented. Phase two begins once the
Alpha reaches half health; it adds patterns and generally shortens the gap
between attacks rather than simply increasing hit points. Existing rarity
treatments stay independent of encounter mechanics.

## The first 25 encounters

| Alpha | Attack type | Opening attacks | Enraged attacks |
| --- | --- | --- | --- |
| Onix | Rock | Rockfall (scattered impacts), Stone Stomp | Rock Slide (impact trail), Rock Tomb (ring), Earthquake (cross) |
| Gyarados | Water | Aqua Tail (beam), Whirlpool (ring) | Hydro Pump (fan), Tidal Wave (sweeping stripes) |
| Machamp | Fighting | Dynamic Punch (targeted impact), Seismic Slam | Cross Chop, Four-Fist Fury (four staggered impacts), Close Combat |
| Charizard | Fire | Flamethrower, Fire Spin (spiral) | Fire Blast (cross), Inferno (five impacts) |
| Blastoise | Water | Twin Cannons (pincer), Rapid Spin (orbit) | Hydro Cannon (wide beam), Cannon Barrage, Waterfall (impact trail) |
| Venusaur | Grass | Vine Whip (fan), Petal Dance (orbit) | Solar Beam, Frenzy Plant (five-point trail), Sludge Bloom (poison impacts) |
| Gengar | Ghost | Shadow Ball, Shadow Sneak (fast beam) | Nightmare (ring), Hex (spiral), Shadow Cross |
| Alakazam | Psychic | Psybeam (cross), Future Sight (long telegraph) | Psycho Cut (fan), Psychic Lattice (four swept lanes), Mind Collapse |
| Dragonite | Dragon | Dragon Rush, Twister (Flying spiral) | Outrage (five-point trail), Draco Meteor (scattered impacts) |
| Electabuzz | Electric | Thunder Punch, Discharge (cross) | Wild Charge, Thunderbolt (pincer), Thunder (five impacts) |
| Arcanine | Fire | Flame Wheel (trail), Heat Wave (ring) | Flare Blitz, Extreme Speed (Normal cross), Burn Up (stomp) |
| Lapras | Ice | Icy Wind (fan), Water Pulse (Water ring) | Blizzard (scattered impacts), Ice Beam (sweep), Sheer Cold (large targeted impact) |
| Pidgeot | Flying | Gust, Wing Attack (pincer) | Hurricane (spiral), Brave Bird (trail), Air Slash (four-beam fan) |
| Scyther | Bug | Fury Cutter (pincer), Wing Blade (Flying beam) | X-Scissor, Swords Dance (orbit), Double Slash |
| Nidoking | Poison | Poison Jab, Bulldoze (Ground trail) | Sludge Wave (ring), Toxic Spikes (impacts), Megahorn (Bug beam) |
| Sandslash | Ground | Dig (impacts), Sand Tomb (ring) | Earth Power (cross), Sandstorm (orbit), Fissure (wide beam) |
| Snorlax | Normal | Body Slam (large stomp), Heavy Slam (impact) | Rollout (Rock sweep), Giga Impact (largest stomp), Stomping Tantrum (Ground impacts) |
| Cloyster | Ice | Icicle Spear (four-beam fan), Spike Cannon (Normal impacts) | Shell Burst (orbit), Icicle Crash (trail), Razor Shell (Water cross) |
| Clefable | Fairy | Moonblast, Dazzling Gleam (orbit) | Star Shower (spiral), Lunar Halo (ring), Fairy Wind (sweep) |
| Crobat | Poison | Venom Fang (trail), Air Cutter (Flying fan) | Cross Poison, Venomous Flight (spiral), Poison Tail (pincer) |
| Steelix | Steel | Iron Tail (sweep), Gyro Ball (orbit) | Iron Slam (pincer), Heavy Metal (stomp), Iron Barrage (trail) |
| Heracross | Bug | Megahorn, Pin Missile (impacts) | Horn Barrage (fan), Rock Blast (Rock trail), Reversal (Fighting stomp) |
| Tyranitar | Dark | Crunch (stomp), Stone Edge (Rock trail) | Dark Pulse (ring), Stone Barrage (Rock impacts), Cataclysm (Ground cross) |
| Ampharos | Electric | Charge Beam, Signal Burst (orbit) | Thunder Field (ring), Lightning Grid (sweep), Thundering Tail (spiral) |
| Pinsir | Bug | Vice Grip (pincer), Seismic Throw (Fighting impact) | Guillotine (heavy pincer), X-Scissor, Horn Crush (ring) |

## Attack geometry and feedback

Each named attack combines parameters with a reusable primitive. Warnings
display the actual damage geometry; an Alpha never silently damages outside
its displayed circle, ring or rounded-end beam.

- **Target / stomp:** warn at the companion's snapshotted position or around
  the Alpha. Escape the circle before impact.
- **Beam / fan:** aim a finite-width ray at the companion's snapshotted
  position, clipping it to the arena's actual boundary. Fan beams spread out
  into clearly separated wedges, with staggered outer impacts.
- **Ring:** only the annulus is dangerous. Either enter the safe centre or
  leave the outer circle; the centre must not be displayed as dangerous.
- **Cross:** two intersecting beams, with an optional delayed second strike.
  Rotate the cross deterministically so dodging requires reading the board.
- **Scatter / trail:** several delayed circles cluster around or form a row
  through the companion's original position. The marks do not track after
  they are telegraphed.
- **Pincer:** two parallel beams form a deliberate safe lane in the middle.
- **Sweep:** successive parallel horizontal or vertical lanes create a
  predictable wave and leave room to pass between impacts.
- **Orbit / spiral:** a ring of discrete circles around the Alpha, or growing
  spiral of circles around the companion's original position, creates
  increasingly dense but readable paths.

Attack warnings are at least 0.9 seconds, plus delays for staggered impacts.
Damage scales from the boss' authored damage; geometry remains bounded on
later endless waves. At most five hazard marks are added by one plan, and a
new special will not be scheduled before the previous plan's final impact.
This preserves a short recovery window and limits replay/rendering work.

## Reuse and verification

`SURVIVAL_BOSSES` and `SURVIVAL_BOSS_IDS` expose the catalogue. The pure
`planSurvivalBossAttack` function receives a boss/companion snapshot, phase,
zero-based attack index, arena size, damage and seed; it returns the attack
name, hazard plans and interval in ticks. `isInsideSurvivalHazard` is the
shared geometry oracle: circle/ring outer edges are exclusive, the ring's
inner boundary is inclusive, and beams are capsules with rounded ends.
There is no wall-clock or random API dependency, so server replay and the
client use identical geometry.

The focused test suite checks species/type integrity, distinct two-phase
scripts, bounded/seeded hazard planning, repeatable sequence rotation and
shape boundaries. It also runs 13,664 synthetic dodge cases, covering every
special with four seeds and positions at the arena's centre, corners and
edges. Every isolated special has a safe held-direction response at the
slowest base companion speed. This is a necessary readability check rather
than a claim that the whole encounter is always winnable: other enemies,
obstacles and overlapping encounter events can constrain movement.
