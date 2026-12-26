# Survival V4: solid arenas and objectives

Survival V4 keeps the same companion, continuous movement, automatic attacks,
seeded waves, upgrades and ordinary verified result screen. It shares the
existing grid palettes and terrain canvas; an encounter may change its floor,
dimensions, interior blockers, enemy species and rarity, hazard schedule and
win condition independently.

## Arena geometry

Opt in with `survival.v4` alongside `v3`. Omitted geometry fields leave the
arena open and start the companion at its usual centre. For a solid arena:

```ts
survival: {
  // Other normal Survival settings, groups and V3 settings remain required.
  tilePaletteId: 'cave',
  cols: 10, rows: 12,
  v3: {},
  v4: {
    obstacles: [
      { x: 3, y: 4 }, { x: 3, y: 5 },
      { x: 6, y: 7 }, { x: 7, y: 7 },
    ],
    playerSpawn: { x: 1, y: 10 },
  },
}
```

All authored coordinates are zero-based tiles. The running engine uses
integer hundredths of a tile and places objectives at the tile centre.
Obstacles are solid, whole-tile blockers with the palette's matching art.
Up to 32 distinct interior obstacles can be authored. The one-tile perimeter
is reserved for reachable edge spawns; no enclosed floor pockets, blocked
objective cells or blocked explicit starting position are valid. An
unspecified starting position chooses the nearest free point if a blocker
covers the centre.

The player and ordinary enemies slide along terrain without stepping through
it. Swept collision checks prevent large dash/knockback steps from skipping a
whole tile. Approaching foes route towards their target via shared,
deterministic reverse breadth-first fields rather than performing independent
path searches; the cache is bounded to 32 fields. Existing ranged shots can
be clipped against the same terrain. Seeded event locations are kept on
walkable ground. The terrain cache is derived solely from authored
round rules; warming or evicting a cache never changes movement.

## Finite objective modes

`v4.objective` is optional. Omit it for the ordinary timed Survival game or
Endless. Alternative objectives use the existing timer limit and cannot be
combined with `endless`; changing the objective does not change reward or
proof validation. The objective state is advanced only by simulation ticks
and included in deterministic replay.

### Hunt

```ts
objective: { kind: 'hunt', bossId: 'onix' }
```

The nominated Alpha must appear in exactly one explicitly authored
single-enemy boss group with that boss ID; the rotating V3 boss pool must be
omitted. Defeating the nominated Alpha ends the encounter immediately, even
when the timer has time remaining. Defeating any other Alpha does not count.
If the player faints or the timer elapses first, the encounter is lost.

### Containment

```ts
objective: {
  kind: 'containment',
  rifts: [{ x: 1, y: 2 }, { x: 8, y: 5 }, { x: 2, y: 10 }],
  chargeTicks: 35,
  radius: 85,
}
```

Hold position near each anomaly while fighting off the swarm. One rift, the
closest unsealed rift within the radius and with a clear sight line, charges
on each 100ms active tick. Leaving it pauses that site's progress without
resetting it. Sealing all sites wins immediately; the timer expiring first is
a loss. The player can seal them in any order. Author between one and six
distinct walkable sites and 10–150 charge ticks per site; total charge time
must fit the encounter's timer. Radius is in hundredths of a tile, defaults to
85 and accepts 45–120. Placement should also leave time for traversal and
evasion; don't put all sites in one corner.

### Defend

```ts
objective: {
  kind: 'defend',
  x: 5, y: 6,
  hp: 180,
  targetPercent: 60,
  label: 'Research beacon',
  // Optional artwork, e.g. appearance: { formId: '25' }
}
```

Keep a stationary point alive while surviving the timer yourself. A stable
fraction of eligible attackers focuses on the objective instead of the player,
determined by their seeded run's enemy IDs. Bosses, fleeing bonuses, explosive
and healing-support specials retain their usual player-oriented behaviour.
The defended point has 10–2000 HP, a shared eight-tick damage cooldown, and
its own compact health display. It receives damage from attackers reaching
it and enemy projectiles; either the player or the objective being reduced to
zero HP loses the encounter. A successful defended-point timer is a win.
Setting `targetPercent` to 0–100 (default 60) adjusts pressure.

## Verification

Run `bun test tests/survival-arena.test.ts`. The module tests validate
geometry, objective layouts and state transitions, exact terrain generation,
solid collision, projectile sight lines and over 400 deterministic routes
through two offset bottlenecks. Legacy rules omit the optional objective
state; old timed and Endless replays remain unchanged.
