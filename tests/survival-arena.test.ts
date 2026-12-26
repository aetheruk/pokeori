import { describe, expect, test } from 'bun:test'
import { meadowSurvivalV3Settings } from '@/data/games/survival'
import type {
  SurvivalSettings,
  SurvivalV4Settings,
} from '@/data/games/survival/types'
import {
  createSurvivalRound,
  createSurvivalState,
  getVerifiedSurvivalResult,
  replaySurvival,
  type SurvivalInput,
  type SurvivalMove,
  type SurvivalState,
  stepSurvival,
  validateSurvivalSettings,
} from '@/utilities/research/survival'
import {
  createSurvivalObjective,
  damageSurvivalObjective,
  moveSurvivalArenaPoint,
  nearestSurvivalArenaPoint,
  recordSurvivalObjectiveBossKill,
  routeSurvivalArenaTarget,
  stepSurvivalObjective,
  survivalArenaLineClear,
  survivalEnemyTarget,
  survivalPlayerStart,
  survivalTerrainMap,
  validateSurvivalArena,
} from '@/utilities/research/survival-arena'

const settings = (v4?: SurvivalV4Settings): SurvivalSettings => ({
  ...meadowSurvivalV3Settings,
  cols: 9,
  rows: 9,
  v3: {},
  v4,
  endless: undefined,
  requireBossDefeat: false,
})

describe('Survival V4 arena authoring', () => {
  test('renders exactly authored blockers and preserves legacy empty terrain and centre', () => {
    const s = settings({
      obstacles: [
        { x: 4, y: 4 },
        { x: 5, y: 5 },
      ],
      playerSpawn: { x: 1, y: 4 },
    })
    expect(validateSurvivalArena(s, 90)).toBe(true)
    expect(survivalTerrainMap(s)[4]).toBe('....#....')
    expect(survivalTerrainMap(s)[5]).toBe('.....#...')
    expect(survivalPlayerStart(s)).toEqual({ x: 150, y: 450 })
    expect(survivalPlayerStart(settings())).toEqual({ x: 450, y: 450 })
    expect(createSurvivalObjective(settings())).toBeUndefined()
    expect(
      survivalTerrainMap(settings()).every((row) => row === '.........'),
    ).toBe(true)
  })

  test('rejects border walls, blocked spawn, duplicate cells and enclosed pockets', () => {
    expect(
      validateSurvivalArena(settings({ obstacles: [{ x: 0, y: 1 }] }), 90),
    ).toBe(false)
    expect(
      validateSurvivalArena(
        settings({ obstacles: [{ x: 3, y: 3 }], playerSpawn: { x: 3, y: 3 } }),
        90,
      ),
    ).toBe(false)
    expect(
      validateSurvivalArena(
        settings({
          obstacles: [
            { x: 3, y: 3 },
            { x: 3, y: 3 },
          ],
        }),
        90,
      ),
    ).toBe(false)
    expect(
      validateSurvivalArena(
        settings({
          obstacles: [
            { x: 3, y: 4 },
            { x: 4, y: 3 },
            { x: 5, y: 4 },
            { x: 4, y: 5 },
          ],
        }),
        90,
      ),
    ).toBe(false)
    expect(validateSurvivalArena({ ...settings({}), v3: undefined }, 90)).toBe(
      false,
    )
    expect(validateSurvivalArena(settings({ auxiliarySlots: 5 }), 90)).toBe(
      false,
    )
  })

  test('objectives validate positions, unique rifts, timing feasibility, specific hunt and finite modes', () => {
    expect(
      validateSurvivalArena(
        settings({
          obstacles: [{ x: 4, y: 4 }],
          objective: {
            kind: 'containment',
            rifts: [{ x: 4, y: 4 }],
            chargeTicks: 20,
          },
        }),
        90,
      ),
    ).toBe(false)
    expect(
      validateSurvivalArena(
        settings({
          objective: {
            kind: 'containment',
            rifts: [
              { x: 2, y: 2 },
              { x: 2, y: 2 },
            ],
            chargeTicks: 20,
          },
        }),
        90,
      ),
    ).toBe(false)
    expect(
      validateSurvivalArena(
        settings({
          objective: {
            kind: 'containment',
            rifts: [
              { x: 2, y: 2 },
              { x: 7, y: 7 },
            ],
            chargeTicks: 150,
          },
        }),
        10,
      ),
    ).toBe(false)
    const hunt = settings({ objective: { kind: 'hunt', bossId: 'onix' } })
    expect(validateSurvivalArena(hunt, 90)).toBe(false)
    hunt.enemyGroups = [
      {
        formId: '95',
        boss: true,
        bossId: 'onix',
        start: 4,
        count: 1,
        gapTicks: 1,
        hp: 40,
        damage: 10,
        speed: 18,
        behavior: 'charge',
        energy: 10,
      },
    ]
    expect(validateSurvivalArena(hunt, 90)).toBe(true)
    expect(
      validateSurvivalArena({ ...hunt, v3: { bossPool: ['onix'] } }, 90),
    ).toBe(false)
    expect(
      validateSurvivalArena(
        settings({ objective: { kind: 'defend', x: 4, y: 5, hp: 9 } }),
        90,
      ),
    ).toBe(false)
    expect(
      validateSurvivalArena(
        settings({
          objective: {
            kind: 'defend',
            x: 4,
            y: 5,
            hp: 100,
            appearance: { formId: '25' },
          },
        }),
        90,
      ),
    ).toBe(true)
    expect(
      validateSurvivalArena(
        {
          ...hunt,
          endless: {
            waveSeconds: 30,
            bossEveryWaves: 1,
            hpGrowthPercent: 20,
            damageGrowthPercent: 10,
            speedGrowth: 1,
            energyGrowth: 1,
            densityEveryWaves: 2,
            maxSpawnBatch: 3,
          },
        },
        90,
      ),
    ).toBe(false)
  })
})

describe('Survival V4 continuous collision and navigation', () => {
  test('slides along rectangular blocks, rejects intrusions, prevents tunnelling and clips projectiles', () => {
    const s = settings({ obstacles: [{ x: 4, y: 4 }] })
    const start = { x: 350, y: 450 }
    expect(moveSurvivalArenaPoint(s, start, 200, 0, 30)).toEqual({
      x: 370,
      y: 450,
    })
    expect(moveSurvivalArenaPoint(s, start, 40, -30, 30)).toEqual({
      x: 370,
      y: 420,
    })
    expect(moveSurvivalArenaPoint(s, { x: 370, y: 420 }, 0, -80, 30)).toEqual({
      x: 370,
      y: 340,
    })
    expect(survivalArenaLineClear(s, start, { x: 650, y: 450 })).toBe(false)
    expect(
      survivalArenaLineClear(s, { x: 320, y: 350 }, { x: 680, y: 350 }),
    ).toBe(true)
    expect(nearestSurvivalArenaPoint(s, { x: 450, y: 450 }, 24)).toEqual({
      x: 450,
      y: 350,
    })
    expect(survivalPlayerStart(s)).toEqual({ x: 450, y: 350 })
    expect(moveSurvivalArenaPoint(s, { x: 870, y: 850 }, 120, 70, 30)).toEqual({
      x: 870,
      y: 870,
    })
  })

  test('routes all interior/perimeter open cells through bottlenecks at mobile companion speeds', () => {
    const s = settings({
      obstacles: [
        ...Array.from({ length: 6 }, (_, i) => ({ x: 3, y: i + 1 })),
        ...Array.from({ length: 6 }, (_, i) => ({ x: 6, y: i + 2 })),
      ],
    })
    expect(validateSurvivalArena(s, 90)).toBe(true)
    const map = survivalTerrainMap(s)
    let routes = 0
    for (let y = 0; y < s.rows; y++)
      for (let x = 0; x < s.cols; x++) {
        if (map[y][x] !== '.') continue
        for (const goal of [
          { x: 50, y: 50 },
          { x: 850, y: 850 },
          { x: 450, y: 350 },
        ]) {
          // Test off-centre coordinates as well, simulating soft separation.
          for (const offset of [-17, 17]) {
            let p = { x: x * 100 + 50 + offset, y: y * 100 + 50 - offset }
            for (let tick = 0; tick < 160; tick++) {
              if (Math.hypot(p.x - goal.x, p.y - goal.y) < 20) break
              const waypoint = routeSurvivalArenaTarget(s, p, goal, 24)
              const d = Math.hypot(waypoint.x - p.x, waypoint.y - p.y) || 1
              const factor = Math.min(1, 19 / d)
              const before = p
              p = moveSurvivalArenaPoint(
                s,
                before,
                (waypoint.x - p.x) * factor,
                (waypoint.y - p.y) * factor,
                24,
              )
              expect(survivalArenaLineClear(s, before, p, 24)).toBe(true)
            }
            expect(Math.hypot(p.x - goal.x, p.y - goal.y)).toBeLessThan(20)
            routes++
          }
        }
      }
    expect(routes).toBeGreaterThan(400)
  })
})

describe('Survival V4 objective state', () => {
  test('hunt only counts the nominated Alpha and ends immediately, not at timer', () => {
    const s = settings({ objective: { kind: 'hunt', bossId: 'onix' } })
    const objective = createSurvivalObjective(s)
    recordSurvivalObjectiveBossKill(objective, 'gyarados')
    expect(
      stepSurvivalObjective(s, objective, { x: 50, y: 50 }, 100, 90),
    ).toBeNull()
    expect(stepSurvivalObjective(s, objective, { x: 50, y: 50 }, 900, 90)).toBe(
      'lost',
    )
    recordSurvivalObjectiveBossKill(objective, 'onix')
    expect(stepSurvivalObjective(s, objective, { x: 50, y: 50 }, 101, 90)).toBe(
      'won',
    )
  })

  test('containment pauses charge outside range and across blocked sight lines; only one rift charges per tick', () => {
    const s = settings({
      objective: {
        kind: 'containment',
        rifts: [
          { x: 2, y: 3 },
          { x: 3, y: 3 },
          { x: 5, y: 4 },
        ],
        chargeTicks: 10,
        radius: 120,
      },
      obstacles: [{ x: 4, y: 4 }],
    })
    const objective = createSurvivalObjective(s)
    if (objective?.kind !== 'containment')
      throw new Error('Missing containment')
    for (let t = 1; t <= 5; t++)
      stepSurvivalObjective(s, objective, { x: 250, y: 350 }, t, 90)
    expect(objective.rifts.map((r) => r.progress)).toEqual([5, 0, 0])
    stepSurvivalObjective(s, objective, { x: 750, y: 750 }, 6, 90)
    expect(objective.rifts.map((r) => r.progress)).toEqual([5, 0, 0])
    for (let t = 7; t < 12; t++)
      stepSurvivalObjective(s, objective, { x: 250, y: 350 }, t, 90)
    expect(objective.rifts[0].sealed).toBe(true)
    for (let t = 12; t < 22; t++)
      stepSurvivalObjective(s, objective, { x: 350, y: 350 }, t, 90)
    expect(objective.rifts[1].sealed).toBe(true)
    stepSurvivalObjective(s, objective, { x: 540, y: 350 }, 22, 90)
    expect(objective.rifts[2].progress).toBe(1)
    stepSurvivalObjective(s, objective, { x: 450, y: 350 }, 23, 90)
    expect(objective.rifts[2].progress).toBe(1) // more than 120 from centre
    for (let t = 24; t < 32; t++)
      stepSurvivalObjective(s, objective, { x: 550, y: 450 }, t, 90)
    expect(
      stepSurvivalObjective(s, objective, { x: 550, y: 450 }, 32, 90),
    ).toBe('won')
  })

  test('defend assigns deterministic attackers, not a copied target; target has independent damage cooldown and outcome', () => {
    const s = settings({
      objective: { kind: 'defend', x: 4, y: 4, hp: 30, targetPercent: 100 },
    })
    const objective = createSurvivalObjective(s)
    if (objective?.kind !== 'defend') throw new Error('Missing defend')
    const player = { x: 50, y: 50 }
    expect(
      survivalEnemyTarget(
        s,
        objective,
        { id: 1, boss: false, behavior: 'chase' },
        player,
      ),
    ).toBe(objective)
    expect(
      survivalEnemyTarget(
        s,
        objective,
        { id: 1, boss: true, behavior: 'chase' },
        player,
      ),
    ).toBe(player)
    expect(
      survivalEnemyTarget(
        s,
        objective,
        { id: 1, boss: false, behavior: 'flee' },
        player,
      ),
    ).toBe(player)
    expect(damageSurvivalObjective(objective, 10, 1)).toBe(true)
    expect(damageSurvivalObjective(objective, 10, 8)).toBe(false)
    expect(objective.hp).toBe(20)
    expect(stepSurvivalObjective(s, objective, player, 900, 90)).toBe('won')
    expect(damageSurvivalObjective(objective, 10, 9)).toBe(true)
    expect(damageSurvivalObjective(objective, 20, 17)).toBe(true)
    expect(objective.hp).toBe(0)
    expect(stepSurvivalObjective(s, objective, player, 17, 90)).toBe('lost')
  })
})

describe('Survival V4 objectives through verified gameplay', () => {
  const fixture = (v4: SurvivalV4Settings): SurvivalSettings => ({
    ...settings({ ...v4, auxiliarySlots: 0 }),
    evolutionLevels: undefined,
    startingEnergy: 0,
    maxLevel: 1,
    arenaEvents: [],
    enemyGroups: [
      {
        formId: '19',
        start: 8,
        count: 1,
        gapTicks: 1,
        hp: 900,
        damage: 1,
        speed: 1,
        behavior: 'chase',
        energy: 0,
      },
    ],
  })

  function play(
    cfg: SurvivalSettings,
    time: number,
    chooseMove: (state: SurvivalState) => SurvivalMove,
  ) {
    expect(validateSurvivalSettings(cfg, time)).toBe(true)
    const round = createSurvivalRound(cfg, 42)
    let state = createSurvivalState(cfg, round)
    const inputs: SurvivalInput[] = []
    while (state.status === 'playing' && state.tick < time * 10) {
      const move = chooseMove(state)
      if (move !== state.move) inputs.push({ tick: state.tick + 1, move })
      const previous = state
      state = stepSurvival(cfg, time, round, previous, { move })!
      expect(
        survivalArenaLineClear(cfg, previous.player, state.player, 30),
      ).toBe(true)
      for (const enemy of state.enemies)
        expect(survivalArenaLineClear(cfg, enemy, enemy, 24)).toBe(true)
    }
    const startTime = 1_000_000
    const proof = {
      kind: 'survival',
      version: 1,
      startTime,
      tick: state.tick,
      inputs,
    }
    expect(replaySurvival(cfg, time, round, startTime, proof)).toEqual(state)
    expect(
      getVerifiedSurvivalResult(
        cfg,
        time,
        round,
        startTime,
        startTime + state.tick * 100,
        proof,
        state.status === 'won',
      ),
    ).toEqual(state)
    expect(
      getVerifiedSurvivalResult(
        cfg,
        time,
        round,
        startTime,
        startTime + state.tick * 100,
        proof,
        state.status !== 'won',
      ),
    ).toBeNull()
    return state
  }

  const steer = (
    a: { x: number; y: number },
    b: { x: number; y: number },
  ): SurvivalMove => {
    const dx = b.x - a.x
    const dy = b.y - a.y
    if (Math.hypot(dx, dy) < 25) return 'idle'
    const horizontal = Math.abs(dx) > 20 ? (dx > 0 ? 'right' : 'left') : ''
    const vertical = Math.abs(dy) > 20 ? (dy > 0 ? 'down' : 'up') : ''
    return (
      vertical && horizontal
        ? `${vertical}-${horizontal}`
        : vertical || horizontal || 'idle'
    ) as SurvivalMove
  }

  test('Hunt nominates a real scheduled boss; defeats are verified before time limit', () => {
    const cfg = fixture({
      objective: { kind: 'hunt', bossId: 'onix' },
      playerSpawn: { x: 4, y: 4 },
    })
    cfg.enemyGroups = [
      {
        formId: '95',
        start: 0,
        count: 1,
        gapTicks: 1,
        hp: 1,
        damage: 1,
        speed: 12,
        behavior: 'chase',
        energy: 0,
        boss: true,
        bossId: 'onix',
      },
    ]
    const state = play(cfg, 20, (s) => {
      const boss = s.enemies.find((e) => e.bossId === 'onix')
      return boss ? steer(s.player, boss) : 'idle'
    })
    expect(state.status).toBe('won')
    expect(state.bossKills).toBe(1)
    expect(state.tick).toBeLessThan(200)
  })

  test('Containment replays travel and partial charging around actual obstacles', () => {
    const cfg = fixture({
      playerSpawn: { x: 1, y: 1 },
      obstacles: [
        { x: 4, y: 2 },
        { x: 4, y: 3 },
      ],
      objective: {
        kind: 'containment',
        rifts: [
          { x: 1, y: 1 },
          { x: 7, y: 1 },
        ],
        chargeTicks: 10,
        radius: 65,
      },
    })
    const state = play(cfg, 20, (s) => {
      if (s.objective?.kind !== 'containment') throw new Error('Missing rifts')
      const goal = s.objective.rifts.find((r) => !r.sealed)
      return goal ? steer(s.player, goal) : 'idle'
    })
    expect(state.status).toBe('won')
    expect(state.tick).toBeGreaterThan(20)
    expect(state.tick).toBeLessThan(200)
    expect(
      state.objective?.kind === 'containment' &&
        state.objective.rifts.every((r) => r.sealed),
    ).toBe(true)
  })

  test('Defend enemies path to a separate target and an actual target loss settles as failure', () => {
    const cfg = fixture({
      playerSpawn: { x: 0, y: 0 },
      obstacles: [
        { x: 4, y: 3 },
        { x: 4, y: 4 },
        { x: 4, y: 5 },
      ],
      objective: { kind: 'defend', x: 7, y: 7, hp: 15, targetPercent: 100 },
    })
    cfg.enemyGroups = [
      {
        formId: '19',
        start: 0,
        count: 1,
        gapTicks: 1,
        hp: 1000,
        damage: 20,
        speed: 26,
        behavior: 'chase',
        energy: 0,
      },
    ]
    const state = play(cfg, 20, () => 'idle')
    expect(state.status).toBe('lost')
    expect(state.objective?.kind === 'defend' && state.objective.hp).toBe(0)
    expect(state.hp).toBeGreaterThan(0)
    expect(state.tick).toBeLessThan(200)
  })
})
