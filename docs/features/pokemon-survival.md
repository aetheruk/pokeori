# Pokémon Survival

A repeatable, one-handed top-down survival arena. Players steer their Pokémon while it automatically attacks nearby opponents. Collect dropped energy, stop the action to choose upgrades, and survive a configurable onslaught. The standard Pokeori result overlay records a verified personal best and ordinary authored rewards only for successful clears. Test content is free and rewardless.

## Selection and balance

A Survival encounter can use the already-selected companion Pokémon (including its form, nickname, shiny and gender appearance), or a fixed loaned Pokémon. The test falls back to Pikachu when there is no companion. No party selection, resource sacrifice, battle PP, item use or permanent stat changes are involved; changing companion before starting a new run changes the character. The selection is snapshotted server-side at entry, so changing the companion mid-run does not affect it.

Base HP/Def/SpDef give a capped 80–150 HP and 0–5 damage reduction. Attack/SpAtk give 14–31 attack power and range 260–335 hundredths of a tile. Speed gives a bounded 5–10 tick attack cooldown and 29–40 movement hundredths/tick. Combat levels, EVs and IVs are intentionally ignored. A Magikarp can win with a sound build; an evolved Pokémon is stronger, but does not trivialise the game. Both defending types are considered for effectiveness; player attacks clamp extreme multipliers to 0.4–2, incoming attacks to 0.5–1.6. Immunity is softened for the arcade format, so neither player nor boss can become mathematically invulnerable.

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

Enemies are spawned at seeded positions along the arena edges, with soft separation, a bounded live count and independently authored HP/speed/contact damage. Chasers pursue continuously; chargers telegraph a fixed direction then dash; ranged enemies keep a distance and telegraph a shot at the player's previous position. Projectiles use the enemy's native type effect. Telegraphs, injured-enemy health bars, boss highlight and damage flashes communicate threats. The player can outrun most normal opponents by moving but must approach energy drops to improve. Hits grant a brief invulnerability window so simultaneous contact does not instantly remove all HP.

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

The energy cost starts at the authored value and rises by the configured amount each level. Unspent energy carries over. The player cannot overlevel the configured cap. Score combines enemies defeated, elapsed active seconds, collected energy, defeated bosses and an early boss-defeat bonus; a successful run additionally adds remaining HP. Personal best is updated on both win and loss, independently of completion rewards. Seeded spawn positions and offers vary on replay.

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
    energyPerLevel: 4, energyLevelGrowth: 2,
    maxEnemies: 48,
    enemyGroups: [
      { formId:'19', start:0, count:15, gapTicks:12,
        hp:15, speed:14, damage:7, energy:1, behavior:'chase' },
      { formId:'95', start:66, count:1, gapTicks:1,
        hp:220, speed:15, damage:18, energy:12,
        behavior:'charge', boss:true, heal:20 },
    ],
  },
}
```

Every group has start in seconds, a count, gap in 100ms ticks, form, HP, speed, contact/projectile damage, drop energy, behavior, optional boss and heal. Up to 30 groups/500 total enemies; simultaneous cap 5–80. Configured spawns must occur before the end of the run. Bosses are single-spawn groups and at least one is mandatory if `requireBossDefeat` is true. The scheduler queues overdue spawns if the active cap is full. Set `requireBossDefeat: false` for a pure timer challenge. Test encounter uses 90 seconds, 106 enemies, final Alpha Onix at 66s, no awards, replayable immediately.

## UI and verification

Standard heart/defeated chips, timer circle, small level-energy bar, score/best chip, actual overworld sprites and compact joystick. Touch, keyboard, diagonal movement, pause, resume, and portrait layouts. No additional text-heavy game header. Reduced-motion disables nonessential animation.

The server snapshots the player and seeded enemy schedule in the active Redis round. Shared integer-position, fixed 100ms simulation runs identically in browser and on server; only direction changes and upgrade decisions are recorded. SessionStorage checkpoints replay exact validated input after refresh, with simulation waiting for input. It does not advance while hidden or paused. Server validates the session timestamp, the chronological bounded transcript, valid move and offered upgrade choices, terminal state, elapsed time and rejects client-claimed scores or rewards. Existing idempotent settlement and Mongo activity state handle score, success and normal reward transactions. The durable session TTL allows two hours for interrupted play; the 300-second simulation cap bounds replay cost. Test run grants no items/XP and does not progress daily wins.
