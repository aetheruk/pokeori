# Pokémon Survival

A repeatable, one-handed top-down survival arena. Players steer their Pokémon while it automatically attacks nearby opponents. Collect dropped energy, stop the action to choose upgrades, and survive a configurable onslaught. The standard Pokeori result overlay records a verified personal best and ordinary authored rewards only for successful clears. Test content is free and rewardless.

## Selection and balance

A Survival encounter can use the already-selected companion Pokémon (including its form, nickname, full rarity treatment, Alpha and gender appearance), or a fixed loaned Pokémon. The test falls back to Pikachu when there is no companion. No party selection, resource sacrifice, battle PP, item use or permanent stat changes are involved; changing companion before starting a new run changes the character. The selection is snapshotted server-side at entry, so changing the companion mid-run does not affect it.

Base HP/Def/SpDef give a capped 88–150 HP and 0–5 damage reduction. Attack/SpAtk give 16–31 attack power and range 260–335 hundredths of a tile. Speed gives a bounded 5–9 tick attack cooldown and 31–40 movement hundredths/tick. Combat levels, EVs and IVs are intentionally ignored, as are battle-only rarity powers. All 23 rarity appearances are rendered on the companion and authored enemy/guard sprites, including Alpha particles, native shiny palettes and masked directional sheet effects. A Magikarp can win with a sound build; an evolved Pokémon is stronger, but the later waves punish poor movement. Both defending types are considered for effectiveness; player attacks clamp extreme multipliers to 0.4–2, incoming attacks to 0.5–1.6. Immunity is softened for the arcade format, so neither player nor boss can become mathematically invulnerable.

## Type attacks

The primary native type determines the starting attack. Dual-type Pokémon may unlock their second attack with Affinity, on its own cooldown, at 75% base strength. All attacks use the same hand-authored elemental SVG art as Pokémon Defence, scaled to the rectangular arena, with animated travel, impact and damage numbers. These are the roles:

| Native type | Attack | Mechanic |
| --- | --- | --- |
| Normal | Swift Strike | Heavy direct hit; pushes a non-boss back |
| Fighting | Aura Fist | Heavy direct hit; pushes a non-boss back |
| Flying | Gust | Chains to two nearby enemies |
| Poison | Toxic Cloud | Lingering periodic damage |
| Ground | Earth Burst | Splash damage around target |
| Rock | Rock Slide | Splash damage around target |
| Bug | Bug Swarm | Chains to two nearby enemies |
| Ghost | Shadow Wisp | Lingering periodic damage |
| Steel | Iron Shards | Slows the target |
| Fire | Flame Burst | Lingering periodic damage |
| Water | Water Pulse | Splash damage around target |
| Grass | Vine Snare | Slows the target |
| Electric | Chain Lightning | Chains to two nearby enemies |
| Psychic | Mind Pulse | Marks target to take more damage |
| Ice | Frost Shards | Slows the target |
| Dragon | Dragon Rush | Heavy direct hit; pushes a non-boss back |
| Dark | Night Slash | Marks target to take more damage |
| Fairy | Starlight | Marks target to take more damage |

### Attack evolutions and mastery (optional)

Encounters can author two milestone levels. At branch level, the player chooses one of two mutually exclusive evolved attacks for their primary type. At mastery level, specialise in the chosen pattern (larger area/stronger effect) or unlock the alternate pattern too at slightly reduced individual extra strength. This replaces the ordinary upgrade offer at those two levels, so no extra clicks or unverified bonuses are added. Each path uses the native elemental artwork and a deterministic combat pattern.

| Type | Path A | Path B |
| --- | --- | --- |
| Normal | Swift Barrage (volley) | Quick Rush (pierce) |
| Fighting | Aura Cannon (pierce) | Counter Stance (ward/counter) |
| Flying | Tailwind (pierce) | Feather Spiral (orbit) |
| Poison | Sludge Pool (field) | Toxic Trail (trail) |
| Ground | Fissure (pierce) | Earthquake (nova) |
| Rock | Rockfall (field) | Stone Orbit (orbit) |
| Bug | Swarm Frenzy (volley) | Infestation (field) |
| Ghost | Phantom Trail (trail) | Spirit Orbit (orbit) |
| Steel | Iron Guard (ward/counter) | Steel Razors (pierce) |
| Fire | Blaze Trail (trail) | Firestorm (field) |
| Water | Tidal Wave (pierce) | Whirlpool (pull) |
| Grass | Razor Leaf Orbit (orbit) | Vine Trap (field) |
| Electric | Chain Surge (volley) | Static Field (field) |
| Psychic | Gravity Well (pull) | Psybeam (pierce) |
| Ice | Blizzard (field) | Ice Shard Orbit (orbit) |
| Dragon | Dragon Lance (pierce) | Dragon Nova (nova) |
| Dark | Night Takedown (execute) | Shadow Trail (trail) |
| Fairy | Dazzling Orbit (orbit) | Fairy Ward (ward/counter) |

Volley finds additional targets near the hit; piercing attacks deal damage through a directional corridor; orbiting sprites and the movement trail deal independent periodic damage; fields linger and pulse; nova affects nearby enemies; vortex pulls non-boss enemies together and deals area damage; ward reduces one incoming hit and counters nearby foes; execute hits wounded targets extra hard. Focus improves the pattern strength/radius, hybrid combines the two. Secondary attacks still use their original type role.

Enemies are spawned at seeded positions along the arena edges, with soft separation, a bounded live count and independently authored HP/speed/contact damage. Chasers pursue continuously; chargers telegraph a fixed direction then dash; ranged enemies keep a distance and telegraph a shot at the player's previous position. Projectiles use the enemy's native type effect. Telegraphs, injured-enemy health bars, boss highlight and damage flashes communicate threats. The player can outrun most normal opponents by moving but must approach energy drops to improve. Hits grant a brief invulnerability window so simultaneous contact does not instantly remove all HP.

### Dynamic arena events and Alpha boss

Authored events appear at seeded locations at specified active seconds: a timed healing Sitrus Berry, a timed crate of energy guarded by actual wild Pokémon, or a hazard centered on the player's position when warned. Cache claims require proximity and defeating the guard IDs; pickups restore only run HP or grant run energy. Guards count towards the enemy cap and score. A cache is skipped if the active cap cannot accommodate its guards. Hazards show a dashed warning before a single impact; moving away before impact avoids the damage. Alpha Onix's `rockfall` pattern launches targeting circles and periodic radial stomps, changes to three offset rockfalls and quicker attacks below half HP, and displays its own health bar. Future bosses can choose `rockfall` or `shockwave` independently of their movement behavior. The UI uses typed projectile, impact, faint particles, larger evolved attacks, energy attraction/pickup trails, healing feedback and a brief damage flash, all with reduced-motion support.

## Run progression

Enemies drop energy as physical, magnetised pickups which use the same Colorless TCG energy icon used by Defence; authored boss/healing drops also restore run HP. Collect enough energy to choose one of three distinct seeded upgrades. Time and enemies pause while the choice is open. Upgrade levels are run-local and capped.

- **Power** (5): +22% damage per rank
- **Haste** (4): one tick shorter attack interval, minimum 3
- **Reach** (4): +45 range per rank
- **Agility** (4): +4 movement per tick
- **Vitality** (4): +16 max HP and restore 22 HP immediately
- **Magnet** (4): +55 pickup attraction range and +5 attraction speed
- **Echo** (2): one extra attack target per rank, if in range
- **Guard** (3): two less incoming damage per rank, minimum one damage
- **Affinity** (1): unlock the native secondary type (dual-type only)

The energy cost starts at the authored value and rises by the configured amount each level, with optional triangular acceleration: cost = base + growth × (level − 1) + acceleration × (level − 1) × (level − 2) / 2. The timed test starts 4, 6, 9, 13, 18, 24 rather than 4, 6, 8, 10, 12, 14. Unspent energy carries over. The encounter level cap is configurable up to 100. When fewer than three regular perks remain, Might (+7% of base attack), Fortitude (+8 maximum HP, heal 12), and Recovery (restore half maximum HP) become repeatable choices, so levels above the finite specialist pool are meaningful. The player cannot overlevel the configured cap. Score combines enemies defeated, elapsed active seconds, collected energy, defeated bosses and an early boss-defeat bonus; a successful run additionally adds remaining HP. Personal best is updated on both win and loss, independently of completion rewards. Seeded spawn positions and offers vary on replay.

## Authoring

Use `gameType: 'survival'`, normal BaseGameConfig requirements, criteria, rewards, category, name, icon and replay flags, and:

```ts
settings: {
  timeLimit: 90, // 10–300 seconds of active simulation
  survival: {
    tilePaletteId: 'grass',
    cols: 10, rows: 12, // 7–15 columns, 7–18 rows
    useCompanion: true, fallbackFormId: '25',
    requireBossDefeat: true,
    startingEnergy: 0, maxLevel: 12,
    energyPerLevel: 4, energyLevelGrowth: 2, energyLevelAcceleration: 1,
    maxEnemies: 48,
    evolutionLevels: { branch: 4, mastery: 8 },
    arenaEvents: [
      { kind:'berry', start:18, durationTicks:110, heal:24 },
      { kind:'cache', start:28, durationTicks:140, energy:10,
        guard:{ formId:'46', count:2, hp:25, speed:15, damage:8 } },
      { kind:'hazard', start:39, warningTicks:10, radius:115, damage:18, type:'rock' },
    ],
    enemyGroups: [
      { formId:'19', start:0, count:15, gapTicks:12,
        hp:15, speed:14, damage:7, energy:1, behavior:'chase' },
      { formId:'95', start:60, count:1, gapTicks:1,
        hp:390, speed:18, damage:23, energy:12,
        behavior:'charge', boss:true, bossPattern:'rockfall', heal:20 },
    ],
  },
}
```

Every group has start in seconds, a count, gap in 100ms ticks, form, HP, speed, contact/projectile damage, drop energy, behavior, optional boss, bossPattern and heal. Up to 30 groups/500 total enemies including event guards; simultaneous cap 5–80. Configured spawns must occur before the end of the run. Bosses are single-spawn groups and at least one is mandatory if `requireBossDefeat` is true. The scheduler queues overdue spawns if the active cap is full. Set `requireBossDefeat: false` for a pure timer challenge. The timed test uses 90 seconds, 122 scheduled enemies plus up to five cache guards, level 4 evolution and level 8 mastery, two berries, two caches, two hazards, and tougher two-phase Alpha Onix at 60s. The early enemies remain approachable; the later swarms have higher HP, damage and density with additional ranged pressure. No awards, replayable immediately. Arena events are optional, ordered by start, capped at 24. All scheduled spawns and hazards must fit inside the simulation time. Mastery must be later than branch and at or before the level cap.

## Endless mode

Set `survival.endless` alongside the normal settings. `enemyGroups` and `arenaEvents` describe a single wave template (all timestamps must fit inside `waveSeconds`); the scheduler repeats it with seeded positions. Normal spawns grow by a bounded batch every configured number of waves, HP/damage grow by a percentage of their original values per wave, and speed and energy reward increase by configured increments. Alpha groups spawn only on every `bossEveryWaves`th wave; bosses retain their two-phase behavior. Cache guards and hazards scale too. Overdue ordinary spawns are skipped rather than accumulating at the live enemy cap; one slot is reserved for Alphas and the oldest unguarded ordinary opponent may be replaced at a full cap. Uncollected drops are coalesced at 256 objects, preserving earned energy. Wave numbers and elapsed time replace the countdown. Runs end on defeat and bank a verified high score through the standard result overlay, with no win or reward for hitting the 30-minute safety ceiling (configurable 10–1800 seconds).

The separate Kanto → Test Pokémon Survival (Endless) has 30-second waves, Alphas every two waves, +32% base HP/+20% base damage/+2 speed/+1 drop energy each wave, increasing batch every two waves to a maximum of five, 60 concurrent enemies, and 100 levels. It uses the current companion or Pikachu fallback; no rewards or Pokémon consumption.

All 23 rarity appearances can be authored with `rarity` on enemy groups/guards, and the loaned companion with `fallbackAppearance` (e.g. `{ rarity:'gold', isAlpha:true }`). The owned companion's persisted rarity and Alpha state are snapshotted by the server. The shared directional sprite renderer uses the identical masked treatments as Box and battle; rarity does not alter arcade mechanics.

## UI and verification

Standard heart/defeated chips, timer circle, small level-energy bar, score/best chip, actual overworld sprites and compact joystick. Touch, keyboard, diagonal movement, pause, resume, and portrait layouts. No additional text-heavy game header. Reduced-motion disables nonessential animation.

The server snapshots the player and seeded enemy schedule in the active Redis round. Shared integer-position, fixed 100ms simulation runs identically in browser and on server; only direction changes and upgrade decisions are recorded. SessionStorage checkpoints replay exact validated input after refresh, with simulation waiting for input. It does not advance while hidden or paused. Server validates the session timestamp, the chronological bounded transcript, valid move and offered upgrade choices, terminal state, elapsed time and rejects client-claimed scores or rewards. Existing idempotent settlement and Mongo activity state handle score, success and normal reward transactions. The durable session TTL allows two hours for interrupted play; the finite 300-second and endless 1800-second simulation caps bound replay cost. Impossible elapsed-time claims are rejected before replay. Test run grants no items/XP and does not progress daily wins.

## Completion, score rewards and companion training

Both timed Survival and Maze Chase support ordinary top-level `rewards` for successful completion and independent optional `settings.scoreRewards` for verified terminal scores, in finite or endless modes. A failed run still banks crossed score thresholds. Like repeating Run/Flap rewards, the thresholds are per run; unlike client-score claims these are calculated from the full server-replayed terminal score and paid together at the ordinary, idempotent result transaction.

```ts
scoreRewards: {
  milestones: [{score: 1000, rewards: [
    {type: 'active_companion_ev', targetId: 'speed', quantity: 2},
  ]}],
  repeatingRewards: [{everyScore: 250, maxOccurrences: 10, rewards: [
    {type: 'active_companion_ev', targetId: 'attack', quantity: 1},
  ]}],
}
```

The reusable `active_companion_ev` reward targets one of hp, attack, defense, specialAttack, specialDefense, speed. The recipient is the actual owned companion snapshotted on game entry; a replaced/released companion cannot redirect the rewards to a different Pokémon. A loaned Pokémon cannot receive EVs. Normal rewards outside games use the current active companion. Awarded EVs respect the matching 252/stat and 510/total cap, recalculate stats, and display the actual amount granted. Repeating score payouts may configure an occurrence limit (default 1000). Both Survival Test encounters and both Gem Chase tests remain reward-free, ready for future authored rewards.
