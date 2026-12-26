import { describe, expect, test } from 'bun:test'
import {
  meadowSurvivalSettings as settings,
  meadowEndlessSurvivalSettings as endless,
  survivalGames,
} from '@/data/games/survival'
import { runSurvivalBot } from './helpers/survival-bot'
import { SURVIVAL_EVOLUTIONS } from '@/utilities/research/survival-evolution'
import { validateGameItem } from '@/data/games/schemas'
import {
  createSurvivalRound,
  createSurvivalState,
  getSurvivalEvolutionPaths,
  getSurvivalLevelCost,
  getSurvivalWave,
  getSurvivalOrbitPositions,
  getSurvivalPlayer,
  getVerifiedSurvivalResult,
  replaySurvival,
  stepSurvival,
  SURVIVAL_MOVES,
  SURVIVAL_SKILLS,
  type SurvivalMove,
  type SurvivalProof,
  type SurvivalRound,
  type SurvivalState,
  type SurvivalUpgrade,
} from '@/utilities/research/survival'
const startTime = 10_000
const duration = 90
describe('Pokémon Survival', () => {
  test('authored fixture passes schema; invalid forms, impossible spawn schedule and missing boss are rejected', () => {
    expect(validateGameItem(survivalGames[0]).success).toBe(true)
    for (const change of [
      { fallbackFormId: 'nope' },
      { enemyGroups: settings.enemyGroups.filter((g) => !g.boss) },
      { enemyGroups: [{ ...settings.enemyGroups[0], start: 89 }] },
    ]) {
      expect(
        validateGameItem({
          ...survivalGames[0],
          settings: { timeLimit: 90, survival: { ...settings, ...change } },
        }).success,
      ).toBe(false)
    }
  })
  test('companion form, type, appearance and capped stats determine a round; fixed encounters loan their specified form', () => {
    const bulba = { speciesId: 1, formId: '1', shiny: true }
    const r = createSurvivalRound(settings, 42, bulba)
    expect(r.player.types).toEqual(['grass', 'poison'])
    expect(r.player.shiny).toBe(true)
    expect(
      createSurvivalRound({ ...settings, useCompanion: false }, 42, bulba)
        .player.formId,
    ).toBe('25')
    expect(createSurvivalRound(settings, 42).player.formId).toBe('25')
    expect(
      getSurvivalPlayer({ speciesId: 129, formId: '129' })!.damage,
    ).toBeGreaterThanOrEqual(14)
    expect(Object.keys(SURVIVAL_SKILLS)).toHaveLength(18)
  })
  test('seeded upgrade offers pause time and only accept offered upgrades, with dual-type affinity available', () => {
    const c = { ...settings, startingEnergy: 10 }
    const r = createSurvivalRound(c, 42, { speciesId: 1, formId: '1' })
    const a = createSurvivalState(c, r)
    expect(a.status).toBe('upgrade')
    expect(a.choices).toHaveLength(3)
    expect(new Set(a.choices).size).toBe(3)
    expect(createSurvivalState(c, r).choices).toEqual(a.choices)
    expect(stepSurvival(c, duration, r, a)).toBeNull()
    const next = stepSurvival(c, duration, r, a, { upgrade: a.choices[0] })!
    expect(next.level).toBe(2)
    expect(next.ranks[a.choices[0]]).toBe(1)
    expect(next.tick).toBe(1)
    expect(a.tick).toBe(0)
  })
  test('direction is server-replayable, diagonal movement has the same speed and cannot leave the arena', () => {
    const r = createSurvivalRound(settings, 42),
      a = createSurvivalState(settings, r)
    const b = stepSurvival(settings, duration, r, a, { move: 'up' })!
    const c = stepSurvival(settings, duration, r, a, { move: 'up-right' })!
    expect(
      Math.abs(
        Math.hypot(c.player.x - a.player.x, c.player.y - a.player.y) -
          Math.abs(b.player.y - a.player.y),
      ),
    ).toBeLessThan(1)
    let current = c
    for (let i = 0; i < 50 && current.status === 'playing'; i++)
      current = stepSurvival(settings, duration, r, current, {
        move: 'up-right',
      })!
    expect(current.player.x).toBeLessThanOrEqual(settings.cols * 100 - 30)
    expect(current.player.y).toBeGreaterThanOrEqual(30)
  })
  test('active skillful play wins with Pikachu, Magikarp and Bulbasaur; idle fails', () => {
    for (const [id, seed] of [['25',42], ['129',25], ['1',42], ['6',42]] as const) {
      const r = createSurvivalRound(settings, seed, {
        formId: id,
        speciesId: Number(id),
      })
      const { s, proof } = runSurvivalBot(r, true)
      expect(s.status).toBe('won')
      expect(s.bossKills).toBe(1)
      expect(s.level).toBeGreaterThan(4)
      expect(s.collectedEnergy).toBeGreaterThan(0)
      expect(
        getVerifiedSurvivalResult(
          settings,
          duration,
          r,
          startTime,
          startTime + 90_000,
          proof,
          true,
        ),
      ).toEqual(s)
      expect(
        getVerifiedSurvivalResult(
          settings,
          duration,
          r,
          startTime,
          startTime + 90_000,
          proof,
          false,
        ),
      ).toBeNull()
      expect(
        getVerifiedSurvivalResult(
          settings,
          duration,
          r,
          startTime,
          startTime + 100,
          proof,
          true,
        ),
      ).toBeNull()
      expect(
        replaySurvival(settings, duration, r, startTime, {
          ...proof,
          tick: proof.tick + 1,
        }),
      ).toBeNull()
    }
    const r = createSurvivalRound(settings, 42)
    const { s, proof } = runSurvivalBot(r, false)
    expect(s.status).toBe('lost')
    expect(s.tick).toBeLessThan(90 * 10)
    expect(
      getVerifiedSurvivalResult(
        settings,
        duration,
        r,
        startTime,
        startTime + 90_000,
        proof,
        false,
      ),
    ).toEqual(s)
  })
  test('transcripts reject out-of-order events, invalid upgrades, wrong sessions and non-terminal claims', () => {
    const r = createSurvivalRound(settings, 42)
    const p: SurvivalProof = {
      kind: 'survival',
      version: 1,
      startTime,
      tick: 2,
      inputs: [{ tick: 1, move: 'right' }],
    }
    expect(replaySurvival(settings, duration, r, startTime, p)?.tick).toBe(2)
    expect(
      getVerifiedSurvivalResult(
        settings,
        duration,
        r,
        startTime,
        startTime + 10000,
        p,
        true,
      ),
    ).toBeNull()
    expect(replaySurvival(settings, duration, r, startTime + 1, p)).toBeNull()
    expect(
      replaySurvival(settings, duration, r, startTime, {
        ...p,
        inputs: [{ tick: 1, upgrade: 'power' }],
      }),
    ).toBeNull()
    expect(
      replaySurvival(settings, duration, r, startTime, {
        ...p,
        inputs: [
          { tick: 2, move: 'up' },
          { tick: 1, move: 'left' },
        ],
      }),
    ).toBeNull()
    expect(
      replaySurvival(settings, duration, r, startTime, {
        ...p,
        inputs: [{ tick: 1, move: 'teleport' }],
      }),
    ).toBeNull()
    expect(
      replaySurvival(settings, duration, r, startTime, { ...p, score: 999999 })
        ?.score,
    ).toBe(0)
  })
})

describe('Survival progression and endless waves', () => {
  test('energy costs accelerate and the schema allows a real 100-level run', () => {
    expect([1,2,3,4,5].map(l => getSurvivalLevelCost(settings,l))).toEqual([4,6,9,13,18])
    expect(getSurvivalLevelCost(settings, 99)).toBeGreaterThan(getSurvivalLevelCost(settings, 50))
    expect(getSurvivalLevelCost({...settings, energyLevelAcceleration: undefined}, 5)).toBe(12)
    expect(validateGameItem(survivalGames[1]).success).toBe(true)
    expect(validateGameItem({...survivalGames[1],settings:{timeLimit:1801,survival:endless}}).success).toBe(false)
    expect(validateGameItem({...survivalGames[1],settings:{timeLimit:1800,survival:{...endless,maxLevel:101}}}).success).toBe(false)
    expect(validateGameItem({...survivalGames[0],settings:{timeLimit:1800,survival:settings}}).success).toBe(false)
    expect(validateGameItem({...survivalGames[1],settings:{timeLimit:1800,survival:{...endless,requireBossDefeat:true}}}).success).toBe(false)
    expect(validateGameItem({...survivalGames[1],settings:{timeLimit:1800,survival:{...endless,evolutionLevels:{branch:99,mastery:100}}}}).success).toBe(true)
  })
  test('levels continue after specialist ranks are capped, with real late perks and no level 101', () => {
    const c = {...settings,maxLevel:100,energyPerLevel:1,energyLevelGrowth:0,energyLevelAcceleration:0,
      startingEnergy:40,requireBossDefeat:false,evolutionLevels:{branch:4,mastery:8},arenaEvents:[],
      enemyGroups:[{...settings.enemyGroups[0],start:19,count:1}]}
    const r = createSurvivalRound(c,42)
    let s = createSurvivalState(c,r)
    s.energy=200 // controlled XP grant; every upgrade is still selected through the real engine.
    while(s.level < 100){
      expect(s.status).toBe('upgrade')
      expect(s.choices.length).toBeGreaterThanOrEqual(2)
      const pick = s.choices.find(k => k === 'fortitude') ?? s.choices[0]
      s = stepSurvival(c,20,r,s,{upgrade:pick})!
    }
    expect(s.level).toBe(100)
    expect(s.status).toBe('playing')
    expect(s.ranks.fortitude).toBeGreaterThan(0)
    expect(s.maxHp).toBeGreaterThan(r.player.maxHp)
    expect(s.ranks['evolve-a']+s.ranks['evolve-b']).toBe(1)
    expect(s.ranks['mastery-focus']+s.ranks['mastery-hybrid']).toBe(1)
    expect(stepSurvival(c,20,r,s,{upgrade:'might'})).toBeNull()
    expect(stepSurvival(c,20,r,s)?.level).toBe(100)
  })
  test('repeat waves scale HP, damage, speed and energy; recurring Alpha fits at cap', () => {
    const c = {...endless, maxEnemies:5,maxLevel:1,arenaEvents:[],
      endless:{...endless.endless!,waveSeconds:10,bossEveryWaves:2,densityEveryWaves:1},
      enemyGroups:[
        { ...endless.enemyGroups[0], count:1, speed:1, hp:1000, damage:2, energy:1},
        { ...endless.enemyGroups.find(g=>g.boss)!,start:2,hp:1000,speed:1,damage:2},
      ]}
    const r=createSurvivalRound(c,1)
    let s=createSurvivalState(c,r)
    // Suppress combat to inspect purely the repeating authored spawn schedule.
    s.nextAttack=1000
    s.invulnerableUntil=1000
    while(s.tick<100)s=stepSurvival(c,50,r,s)!
    expect(getSurvivalWave(c,s.tick)).toBe(1)
    expect(s.enemies).toHaveLength(1)
    s=stepSurvival(c,50,r,s)!
    expect(getSurvivalWave(c,s.tick)).toBe(2)
    expect(s.enemies).toHaveLength(3)
    const scaled=s.enemies[1]
    expect(scaled.maxHp).toBe(1320)
    expect(scaled.speed).toBe(3)
    expect(scaled.energy).toBe(2)
    expect(scaled.damage).toBe(2)
    while(s.tick<321){
      s=stepSurvival(c,50,r,s)!
      expect(s.enemies.length).toBeLessThanOrEqual(5)
    }
    expect(s.enemies.filter(e=>e.boss)).toHaveLength(2)
    expect(s.enemies.filter(e=>e.boss).map(e=>e.maxHp)).toEqual([1320,1960])
  })
  test('long endless run replays beyond the former five-minute limit and banks only verified terminal scores', () => {
    const r=createSurvivalRound(endless,42,{speciesId:212,formId:'212'})
    const {s,proof}=runSurvivalBot(r,true,1,true,endless,1800)
    expect(s.status).toBe('lost')
    expect(s.tick).toBeGreaterThan(3000)
    expect(s.bossKills).toBeGreaterThanOrEqual(3)
    expect(s.level).toBeGreaterThan(25)
    expect(getVerifiedSurvivalResult(endless,1800,r,startTime,startTime+s.tick*100,proof,false)).toEqual(s)
    expect(getVerifiedSurvivalResult(endless,1800,r,startTime,startTime+s.tick*100,proof,true)).toBeNull()
    expect(getVerifiedSurvivalResult(endless,1800,r,startTime,startTime+200,proof,false)).toBeNull()
  })
  test('endless safety ceiling ends the run without a false victory', () => {
    const c={...endless,maxLevel:1,arenaEvents:[],enemyGroups:[{...endless.enemyGroups[0],count:1,hp:1,damage:1,speed:1}],
      endless:{...endless.endless!,waveSeconds:10}}
    const r=createSurvivalRound(c,42)
    const {s,proof}=runSurvivalBot(r,true,6,true,c,310)
    expect(s.tick).toBe(3100)
    expect(s.status).toBe('lost')
    expect(s.hp).toBeGreaterThan(0)
    expect(getVerifiedSurvivalResult(c,310,r,startTime,startTime+310000,proof,false)).toEqual(s)
  })
})

test('all eighteen native type attacks apply their role and immunity is softened', () => {
  const ids: Record<keyof typeof SURVIVAL_SKILLS, string> = {
    normal: '19',
    fighting: '66',
    flying: '641',
    poison: '23',
    ground: '27',
    rock: '74',
    bug: '10',
    ghost: '92',
    steel: '379',
    fire: '4',
    water: '7',
    grass: '1',
    electric: '25',
    psychic: '63',
    ice: '361',
    dragon: '147',
    dark: '197',
    fairy: '35',
  }
  const r = createSurvivalRound(settings, 42)
  for (const type of Object.keys(SURVIVAL_SKILLS) as Array<
    keyof typeof SURVIVAL_SKILLS
  >) {
    // The shared role engine accepts any native type. Use a controlled target
    // cluster, not a damage comparison between differently sized species.
    const initial = createSurvivalState(settings, r)
    const spawned = stepSurvival(settings, duration, r, initial)!
    const template = spawned.enemies[0]
    spawned.enemies = [0, 1, 2].map((i) => ({
      ...structuredClone(template),
      id: i + 100,
      hp: 500,
      maxHp: 500,
      x: spawned.player.x + 100 + i * 45,
      y: spawned.player.y,
      speed: 1,
      types: ['normal'],
    }))
    spawned.nextAttack = spawned.tick + 1
    const round = { ...r, player: { ...r.player, types: [type] } }
    const next = stepSurvival(settings, duration, round, spawned)!
    expect(next.hits.every((hit) => hit.type === type && hit.damage > 0)).toBe(
      true,
    )
    expect(next.hits.length).toBeGreaterThan(0)
    if (['electric', 'flying', 'bug', 'water', 'ground', 'rock'].includes(type))
      expect(next.hits.length).toBeGreaterThan(1)
    if (['grass', 'ice', 'steel'].includes(type))
      expect(next.enemies[0].slowUntil).toBeGreaterThan(next.tick)
    if (['fire', 'poison', 'ghost'].includes(type))
      expect(next.enemies[0].burnUntil).toBeGreaterThan(next.tick)
    if (['psychic', 'dark', 'fairy'].includes(type))
      expect(next.enemies[0].markUntil).toBeGreaterThan(next.tick)
    expect(
      getSurvivalPlayer({ formId: ids[type], speciesId: Number(ids[type]) })
        ?.types,
    ).toContain(type)
  }
  const spawned = stepSurvival(
    settings,
    duration,
    r,
    createSurvivalState(settings, r),
  )!
  spawned.enemies = [
    {
      ...spawned.enemies[0],
      hp: 500,
      maxHp: 500,
      x: spawned.player.x + 100,
      y: spawned.player.y,
      types: ['ground'],
    },
  ]
  const immune = stepSurvival(settings, duration, r, spawned)!
  expect(immune.hits[0].damage).toBeGreaterThan(0)
  spawned.enemies[0].types = ['water', 'flying']
  const weak = stepSurvival(settings, duration, r, spawned)!
  expect(weak.hits[0].damage).toBeGreaterThan(immune.hits[0].damage)
})

test('branching attacks offer two distinct choices and mastery cannot be forged', () => {
  const r = createSurvivalRound(settings, 42)
  const s = createSurvivalState(settings, r)
  s.level = 3
  s.energy = s.nextEnergy
  const offered = stepSurvival(settings, duration, r, s)!
  expect(offered.choices).toEqual(['evolve-a', 'evolve-b'])
  expect(
    stepSurvival(settings, duration, r, offered, { upgrade: 'mastery-hybrid' }),
  ).toBeNull()
  const branch = stepSurvival(settings, duration, r, offered, {
    upgrade: 'evolve-b',
  })!
  expect(branch.ranks['evolve-b']).toBe(1)
  expect(branch.ranks['evolve-a']).toBe(0)
  branch.level = 7
  branch.energy = branch.nextEnergy
  const mastery = stepSurvival(settings, duration, r, branch)!
  expect(mastery.choices).toEqual(['mastery-focus', 'mastery-hybrid'])
  const mixed = stepSurvival(settings, duration, r, mastery, {
    upgrade: 'mastery-hybrid',
  })!
  expect(mixed.ranks['mastery-hybrid']).toBe(1)
  expect(mixed.ranks['mastery-focus']).toBe(0)
  expect(
    replaySurvival(settings, duration, r, startTime, {
      kind: 'survival',
      version: 1,
      startTime,
      tick: 1,
      inputs: [{ tick: 1, upgrade: 'evolve-a' }],
    }),
  ).toBeNull()
})

test('arena caches remain locked until their actual guards are defeated; hazard warning is safe', () => {
  const c = {
    ...settings,
    evolutionLevels: undefined,
    requireBossDefeat: false,
    enemyGroups: [{ ...settings.enemyGroups[0], start: 8, count: 1 }],
    arenaEvents: [
      {
        kind: 'cache' as const,
        start: 0,
        durationTicks: 100,
        energy: 11,
        guard: { formId: '19', count: 2, hp: 200, speed: 1, damage: 1 },
      },
      {
        kind: 'hazard' as const,
        start: 1,
        warningTicks: 8,
        radius: 130,
        damage: 15,
        type: 'rock' as const,
      },
    ],
  }
  const r = createSurvivalRound(c, 13)
  let s = stepSurvival(c, 20, r, createSurvivalState(c, r))!
  const cache = s.arenaMarkers.find((m) => m.kind === 'cache')!
  expect(cache.guardIds).toHaveLength(2)
  s.player = { x: cache.x, y: cache.y }
  s = stepSurvival(c, 20, r, s)!
  expect(s.collectedEnergy).toBe(0)
  expect(s.arenaMarkers.some((m) => m.id === cache.id)).toBe(true)
  for (const e of s.enemies) if (cache.guardIds.includes(e.id)) e.hp = 0
  s = stepSurvival(c, 20, r, s)!
  expect(s.collectedEnergy).toBeGreaterThanOrEqual(11)
  expect(s.arenaMarkers.some((m) => m.id === cache.id)).toBe(false)
  while (s.tick < 10)
    s = stepSurvival(
      c,
      20,
      r,
      s,
      s.status === 'upgrade' ? { upgrade: s.choices[0] } : {},
    )!
  const hazard = s.arenaMarkers.find((m) => m.kind === 'hazard')!
  expect(hazard.impacted).toBe(false)
  const hp = s.hp
  while (s.tick < hazard.impactTick)
    s = stepSurvival(
      c,
      20,
      r,
      s,
      s.status === 'upgrade' ? { upgrade: s.choices[0] } : {},
    )!
  expect(s.arenaMarkers.find((m) => m.id === hazard.id)?.impacted).toBe(true)
  expect(s.hp).toBeLessThan(hp)
})

test('Alpha boss telegraphs an initial rockfall and phase two adds multiple targeted hazards', () => {
  const c = {
    ...settings,
    evolutionLevels: undefined,
    arenaEvents: [],
    enemyGroups: [{ ...settings.enemyGroups.find((g) => g.boss)!, start: 0 }],
  }
  const r = createSurvivalRound(c, 42)
  let s = stepSurvival(c, 30, r, createSurvivalState(c, r))!
  s.nextAttack = 1000
  s.enemies[0].nextBossAttack = s.tick + 1
  s = stepSurvival(c, 30, r, s)!
  expect(s.enemies[0].phase).toBe(1)
  expect(s.arenaMarkers.filter((m) => m.kind === 'hazard')).toHaveLength(1)
  expect(s.arenaMarkers[0].impactTick).toBeGreaterThan(s.tick)
  s.enemies[0].hp = Math.floor(s.enemies[0].maxHp / 2)
  s.enemies[0].nextBossAttack = s.tick + 1
  s = stepSurvival(c, 30, r, s)!
  expect(s.enemies[0].phase).toBe(2)
  expect(s.arenaMarkers.filter((m) => m.kind === 'hazard')).toHaveLength(4)
  const proof: SurvivalProof = {
    kind: 'survival',
    version: 1,
    startTime,
    tick: 30,
    inputs: [],
  }
  expect(replaySurvival(c, 30, r, startTime, proof)).toEqual(
    replaySurvival(c, 30, r, startTime, proof),
  )
})

test('every type offers distinct branch patterns with visible damage geometry and focused mastery extends the orbit', () => {
  const c = { ...settings, arenaEvents: [], evolutionLevels: undefined }
  const r = createSurvivalRound(c, 42)
  for (const type of Object.keys(SURVIVAL_EVOLUTIONS) as Array<
    keyof typeof SURVIVAL_EVOLUTIONS
  >) {
    const paths = SURVIVAL_EVOLUTIONS[type]
    expect(paths[0].pattern).not.toBe(paths[1].pattern)
    for (const i of [0, 1] as const) {
      const round = { ...r, player: { ...r.player, types: [type] } }
      const s = stepSurvival(c, duration, round, createSurvivalState(c, round))!
      s.tick = 4
      s.nextAttack = 5
      const original = s.enemies[0]
      s.enemies = [0, 1, 2, 3, 4, 5].map((n) => ({
        ...structuredClone(original),
        id: 100 + n,
        x: s.player.x + 80 + n * 35,
        y: s.player.y,
        hp: 450,
        maxHp: 1000,
        speed: 1,
        types: ['normal'],
      }))
      s.ranks[i === 0 ? 'evolve-a' : 'evolve-b'] = 1
      expect(getSurvivalEvolutionPaths(s, type)).toEqual([paths[i]])
      const evolved = stepSurvival(c, duration, round, s, { move: 'right' })!
      const pattern = paths[i].pattern
      if (pattern === 'field' || pattern === 'trail')
        expect(evolved.zones.some((z) => z.pattern === pattern)).toBe(true)
      if (['pierce', 'nova', 'pull'].includes(pattern))
        expect(evolved.pulses.some((p) => p.pattern === pattern)).toBe(true)
      if (pattern === 'ward')
        expect(
          evolved.wardUntil > evolved.tick ||
            evolved.pulses.some((p) => p.pattern === 'ward'),
        ).toBe(true)
      if (pattern === 'volley' || pattern === 'execute')
        expect(evolved.hits.some((hit) => (hit.intensity ?? 1) > 1.3)).toBe(
          true,
        )
      if (pattern === 'orbit') {
        expect(getSurvivalOrbitPositions(evolved, type)).toHaveLength(3)
        evolved.ranks['mastery-focus'] = 1
        expect(getSurvivalOrbitPositions(evolved, type)).toHaveLength(4)
      }
      s.ranks['mastery-hybrid'] = 1
      expect(getSurvivalEvolutionPaths(s, type)).toHaveLength(2)
    }
  }
})
