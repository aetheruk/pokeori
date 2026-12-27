import { describe, expect, test } from 'bun:test'
import {
  CHESS_FAMILIES,
  ACADEMY_FAMILIES,
  CHESS_POWERS,
  CHESS_FAMILY_MAP,
  GENERATED_CHESS_FAMILIES,
  generateChessRoster,
  getGeneratedChessFamily,
  generatedChessStats,
  generatedChessFamilyStats,
  generatedItemChessStats,
  chessFormName,
  validChessRoster,
  validChessRosterSnapshot,
  isUnevolvedChessRecruit,
  CHESS_RULES as R,
  chessForm,
} from '@/data/games/auto-chess'
import { allPokemon } from '@/data/pokemon'
import { EVOLUTIONS } from '@/data/evolutions'
import {
  newChessRun,
  recruitChess,
  rerollChess,
  placeChess,
  chessBench,
  chessTeam,
  chessSynergies,
  startChess,
  tickChess,
  finishChess,
  nextChessRound,
  expandChess,
  sellChess,
  chessAttack,
  chessEnemyPieces,
  chessPreviewUnits,
  chessSignatureType,
  chessRefreshCost,
  chessRoundLimit,
  chessMaxCapacity,
  fillChessTeam,
  chessCapacityCost,
  chessSellValue,
  buyChessItem,
  chessPieceForm,
  chessEvolutionOptions,
  canUseChessItem,
  CHESS_ITEM_COST,
  chessUnit,
  type ChessRun,
} from '@/utilities/research/auto-chess'

describe('Auto Chess proof of concept', () => {
  test('all families resolve real Pokémon, including shorter evolution lines', () => {
    for (const family of CHESS_FAMILIES)
      for (let rank = 1; rank <= 3; rank++)
        expect(chessForm(family.id, rank).types.length).toBeGreaterThan(0)
  })
  test('recruitment, deterministic shop and automatic three-copy evolution preserve placement', () => {
    let run = newChessRun()
    run = recruitChess(run, 0)
    run = placeChess(run, 'p0', { col: 1, row: 3 })
    run = recruitChess(run, 3)
    run = recruitChess(run, 1)
    run = rerollChess(run)
    expect(run.shop[1]).toBe('charmander')
    run = recruitChess(run, 1)
    expect(run.coins).toBe(1)
    expect(run.lastEvolution).toBe('Charmeleon')
    expect(run.pieces).toHaveLength(2)
    expect(chessTeam(run)).toEqual([
      { id: 'p0', family: 'charmander', rank: 2, position: { col: 1, row: 3 } },
    ])
    expect(chessBench(run)).toHaveLength(1)
    expect(recruitChess(run, 1)).toBe(run)
    expect(recruitChess(run, 0)).toBe(run)
    expect(rerollChess(newChessRun()).shop).toEqual(
      rerollChess(newChessRun()).shop,
    )
  })
  test('capacity, bounds, bench swaps and selling cannot mutate an illegal run', () => {
    let run = newChessRun()
    for (const index of [0, 1, 2, 4]) run = recruitChess(run, index)
    expect(placeChess(run, 'p0', { col: 0, row: 1 })).toBe(run)
    run = placeChess(run, 'p0', { col: 0, row: 3 })
    run = placeChess(run, 'p1', { col: 1, row: 3 })
    run = placeChess(run, 'p2', { col: 2, row: 3 })
    expect(placeChess(run, 'p3', { col: 3, row: 3 })).toBe(run)
    run = placeChess(run, 'p3', { col: 2, row: 3 })
    expect(chessBench(run)[0]?.id).toBe('p2')
    expect(expandChess(run)).toBe(run)
    const sold = sellChess(run, 'p2')
    expect(sold.coins).toBe(run.coins + 1)
    expect(sold.pieces.length).toBe(3)
    expect(expandChess({ ...run, coins: 5 }).capacity).toBe(4)
  })
  test('distinct families count toward synergy; shared type chart handles weakness', () => {
    expect(
      chessSynergies([
        { id: '1', family: 'charmander', rank: 1, position: null },
        { id: '2', family: 'charmander', rank: 1, position: null },
      ]).find((s) => s.type === 'fire')?.tier,
    ).toBe(0)
    expect(
      chessSynergies([
        { id: '1', family: 'charmander', rank: 1, position: null },
        { id: '2', family: 'growlithe', rank: 1, position: null },
      ]).find((s) => s.type === 'fire')?.tier,
    ).toBe(1)
    expect(
      chessAttack({ types: ['fire'] }, { types: ['grass', 'bug'] }).multiplier,
    ).toBe(2)
    expect(
      chessAttack({ types: ['electric'] }, { types: ['ground'] }).multiplier,
    ).toBe(0.35)
    expect(
      chessAttack(
        { types: ['electric', 'steel'] },
        { types: ['ground', 'rock'] },
      ).type,
    ).toBe('steel')
  })
  test('simulation is deterministic, legal and bounded for every round', () => {
    let run = newChessRun()
    for (const i of [0, 1, 2]) run = recruitChess(run, i)
    for (let i = 0; i < 3; i++)
      run = placeChess(run, `p${i}`, { col: i * 2, row: 3 })
    for (let round = 1; round <= R.rounds; round++) {
      const start = startChess({ ...run, round })!
      let combat = start.combat,
        copies = start.combat
      for (let t = 0; t < R.maxBeats && !combat.result; t++) {
        combat = tickChess(combat)
        copies = tickChess(copies)
        const live = combat.units.filter((u) => u.hp > 0)
        expect(
          new Set(live.map((u) => `${u.position.col},${u.position.row}`)).size,
        ).toBe(live.length)
        expect(
          combat.units.every(
            (u) =>
              u.hp >= 0 &&
              u.hp <= u.maxHp &&
              u.position.col >= 0 &&
              u.position.col < 6 &&
              u.position.row >= 0 &&
              u.position.row < 6,
          ),
        ).toBe(true)
      }
      expect(combat).toEqual(copies)
      expect(combat.result).not.toBeNull()
      expect(combat.units.filter((u) => u.side === 'enemy')).toHaveLength(
        chessEnemyPieces(round).length,
      )
      const result = finishChess(start.run, combat.result!)
      expect(result.lives).toBe(run.lives - (combat.result === 'loss' ? 1 : 0))
      expect(result.coins).toBeGreaterThan(run.coins)
      expect(finishChess(result, combat.result!)).toBe(result)
      if (round < R.rounds) expect(nextChessRound(result).round).toBe(round + 1)
      else expect(result.phase).toBe('complete')
    }
  })
})

describe('Canonical Auto Chess catalogue', () => {
  const allForms = allPokemon.flatMap((s) => s.forms)
  test('every canonical form is a direct recruit, with finite balanced rank progression', () => {
    const starts = new Set(GENERATED_CHESS_FAMILIES.map((f) => f.startFormId))
    expect(starts.size).toBe(allForms.length)
    expect(new Set(GENERATED_CHESS_FAMILIES.map((f) => f.id)).size).toBe(
      GENERATED_CHESS_FAMILIES.length,
    )
    for (const form of allForms) {
      const [id] = generateChessRoster(42, {
        mode: 'fixed',
        familyIds: [form.id],
      })
      expect(chessForm(id!, 1).id).toBe(form.id)
      const run = newChessRun(42, false, {
        ruleset: 'academy',
        tutorial: false,
        roster: { mode: 'fixed', familyIds: [form.id] },
      })
      const recruited = recruitChess(run, 0)
      expect(chessTeam(recruited)[0]?.family).toBe(id)
      expect(startChess(recruited)?.combat.units[0]?.types).toEqual(
        form.types.map((t) => t.toLowerCase()),
      )
    }
    for (const f of GENERATED_CHESS_FAMILIES) {
      expect(f.forms.length).toBeGreaterThanOrEqual(1)
      expect(f.forms.length).toBeLessThanOrEqual(3)
      expect(f.cost).toBeGreaterThanOrEqual(1)
      expect(f.cost).toBeLessThanOrEqual(4)
      const ranks = [1, 2, 3].map((r) => generatedChessFamilyStats(f, r))
      expect(
        ranks.every((s) =>
          Object.values(s)
            .filter((v) => typeof v === 'number')
            .every((v) => Number.isFinite(v) && v > 0),
        ),
      ).toBe(true)
      expect(ranks[1]!.maxHp).toBeGreaterThan(ranks[0]!.maxHp)
      expect(ranks[2]!.maxHp).toBeGreaterThan(ranks[1]!.maxHp)
      expect(ranks[1]!.damage).toBeGreaterThan(ranks[0]!.damage)
      expect(ranks[2]!.damage).toBeGreaterThan(ranks[1]!.damage)
    }
    const cheap = generatedChessStats(chessForm('chess:10>11>12', 3), 3, 1)
    const legendary = generatedChessStats(chessForm('chess:150', 1), 1, 4)
    expect(cheap.maxHp).toBeGreaterThan(legendary.maxHp)
    expect(cheap.damage).toBeGreaterThan(legendary.damage)
  })
  test('regional, branching and special forms resolve correctly without bogus mega/cosplay evolution', () => {
    expect(getGeneratedChessFamily('chess:133>700')?.forms).toEqual([
      '133',
      '700',
    ])
    expect(getGeneratedChessFamily('chess:133>196')?.forms).toEqual([
      '133',
      '196',
    ])
    expect(getGeneratedChessFamily('chess:412-sandy>10004')?.forms).toEqual([
      '412-sandy',
      '10004',
    ])
    expect(getGeneratedChessFamily('chess:25>10100')?.forms).toEqual([
      '25',
      '10100',
    ])
    expect(getGeneratedChessFamily('chess:665>666-polar')?.forms).toEqual([
      '665',
      '666-polar',
    ])
    expect(getGeneratedChessFamily('chess:744>10152')?.forms).toEqual([
      '744',
      '10152',
    ])
    expect(getGeneratedChessFamily('chess:10094')?.forms).toEqual(['10094'])
    expect(getGeneratedChessFamily('chess:10304')?.forms).toEqual(['10304'])
    expect(chessFormName(chessForm('chess:412-sandy>10004', 1))).toContain(
      'Sandy Cloak',
    )
    expect(
      chessSynergies([
        { id: 'a', family: 'chess:133>196', rank: 1, position: null },
        { id: 'b', family: 'chess:133>700', rank: 1, position: null },
      ]).find((s) => s.type === 'normal')?.count,
    ).toBe(1)
  })
  test('36-family random rosters have distinct lineages, cheap roles and eighteen types', () => {
    const config = { mode: 'random' as const, size: 36 }
    const snapshots = new Set<string>()
    for (let i = 0; i < 100; i++) {
      const roster = generateChessRoster((i + 1) * 7919, config)
      snapshots.add(roster.join(','))
      expect(roster).toEqual(generateChessRoster((i + 1) * 7919, config))
      expect(roster).toHaveLength(36)
      expect(
        new Set(roster.map((id) => getGeneratedChessFamily(id)!.lineage)).size,
      ).toBe(36)
      expect(new Set(roster.flatMap((id) => chessForm(id, 1).types)).size).toBe(
        18,
      )
      for (const role of ['guard', 'striker', 'caster'])
        expect(
          roster.filter((id) => {
            const f = getGeneratedChessFamily(id)!
            return f.role === role && f.cost <= 2
          }).length,
        ).toBeGreaterThanOrEqual(2)
    }
    expect(snapshots.size).toBe(100)
  })
  test('fixed and random rosters are frozen and never admit out-of-pool recruits or opponents', () => {
    const settings = {
      ruleset: 'academy' as const,
      tutorial: true,
      roster: {
        mode: 'fixed' as const,
        familyIds: ['133', '412-sandy', '10177', '10304', '150'],
      },
    }
    expect(validChessRoster(settings.roster)).toBe(true)
    expect(
      validChessRoster({ mode: 'fixed', familyIds: ['133', 'chess:133>700'] }),
    ).toBe(false)
    expect(
      validChessRoster({ mode: 'fixed', familyIds: ['nonexistent'] }),
    ).toBe(false)
    const round = createChessRound(42, true, settings)
    expect(round.seed).toBe(42)
    const proof: ChessProof = {
      kind: 'auto-chess',
      version: 2,
      startTime: 111,
      actions: [],
    }
    const first = replayChess(round, 111, proof)!.run
    expect(first.roster).toEqual(round.roster)
    const pool = new Set(first.roster)
    expect(first.shop.every((id) => pool.has(id!))).toBe(true)
    for (let i = 1; i <= 100; i++) {
      expect(chessEnemyPieces(i, first).every((p) => pool.has(p.family))).toBe(
        true,
      )
      const rerolled = rerollChess({ ...first, round: i })
      expect(rerolled.shop.every((id) => pool.has(id!))).toBe(true)
    }
    expect(
      replayChess(
        { ...round, roster: ['chess:150', ...round.roster!.slice(1)] },
        111,
        proof,
      ),
    ).toBeNull()
    const configured = validateGameItem({
      ...autoChessGames[0],
      settings: { autoChess: settings },
    })
    expect(configured.success).toBe(true)
    expect(
      validateGameItem({
        ...autoChessGames[0],
        settings: {
          autoChess: {
            ...settings,
            roster: { mode: 'fixed', familyIds: ['bad'] },
          },
        },
      }).success,
    ).toBe(false)
    const random = createChessRound(42, true, {
      ...settings,
      roster: { mode: 'random', size: 36 },
    })
    expect(random.roster).toHaveLength(36)
    expect(replayChess(random, 111, proof)?.run.roster).toEqual(random.roster)
    expect(replayChess({ ...random, roster: undefined }, 111, proof)).toBeNull()
    const actions: ChessAction[] = [
      { kind: 'recruit', index: 0 },
      { kind: 'recruit', index: 2 },
      { kind: 'recruit', index: 4 },
      { kind: 'recruit', index: 1 },
      { kind: 'recruit', index: 3 },
      { kind: 'battle' },
    ]
    const result = replayChess(random, 111, { ...proof, actions })!
    expect(result.run.phase).toBe('result')
    expect(result.run.lastResult).toBe('win')
    expect(result.combat).toEqual(
      replayChess(random, 111, { ...proof, actions })!.combat,
    )
  })
})

import { autoChessGames, AUTO_CHESS_TEST_ID } from '@/data/games/auto-chess'
import { getGameById } from '@/data/games'
import { getGameActivityRouteForId } from '@/utilities/games/activity-domain'
import { validateGameItem } from '@/data/games/schemas'
import { getRequiredResearchWins } from '@/utilities/research/required-wins'
import {
  createChessRound,
  replayChess,
  getVerifiedChessResult,
  CHESS_MAX_ACTIONS,
  type ChessAction,
  type ChessProof,
} from '@/utilities/research/auto-chess'

describe('Live Auto Chess test encounter', () => {
  const started = 12345
  const round = createChessRound(42, true)
  const prefix: ChessAction[] = [
    { kind: 'recruit', index: 0 },
    { kind: 'place', id: 'p0', position: { col: 2, row: 3 } },
    { kind: 'recruit', index: 3 },
    { kind: 'recruit', index: 1 },
    { kind: 'reroll' },
    { kind: 'recruit', index: 1 },
    { kind: 'place', id: 'p2', position: { col: 3, row: 3 } },
  ]
  const proof = (actions: ChessAction[], abandoned?: true): ChessProof => ({
    kind: 'auto-chess',
    version: 1,
    startTime: started,
    actions,
    ...(abandoned ? { abandoned: true as const } : {}),
  })
  test('catalogue, route and reward-free Test settings', () => {
    const game = getGameById(AUTO_CHESS_TEST_ID)!
    expect(game).toEqual(autoChessGames[0]!)
    expect(game.subCategory).toBe('Test')
    expect(game.rewards).toEqual([])
    expect(game.requirements).toEqual([])
    expect(game.isEligibleForReplay).toBe(true)
    expect(validateGameItem(game).success).toBe(true)
    expect(getRequiredResearchWins(game)).toBe(1)
    expect(getGameActivityRouteForId(game.id)).toBe('/game/games/auto-chess')
  })
  test('reconstructs exact preparation and battle on resume, no client outcome accepted', () => {
    const restored = replayChess(round, started, proof(prefix))!
    expect(restored.run.pieces.find((p) => p.id === 'p0')?.rank).toBe(2)
    expect(restored.run.coins).toBe(1)
    const live = startChess(restored.run)!
    let combat = live.combat
    while (!combat.result) combat = tickChess(combat)
    const replayed = replayChess(
      round,
      started,
      proof([...prefix, { kind: 'battle' }]),
    )!
    expect(replayed.combat).toEqual(combat)
    expect(replayed.run).toEqual(finishChess(live.run, combat.result))
    expect(
      getVerifiedChessResult(
        round,
        started,
        proof([...prefix, { kind: 'battle' }]),
        true,
      ),
    ).toBeNull()
    expect(
      getVerifiedChessResult(
        round,
        started,
        proof([...prefix, { kind: 'battle' }]),
        false,
      ),
    ).toBeNull()
    expect(
      getVerifiedChessResult(round, started, proof(prefix, true), false)
        ?.status,
    ).toBe('lost')
    expect(
      getVerifiedChessResult(round, started, proof(prefix, true), true),
    ).toBeNull()
    expect(replayChess(round, started + 1, proof(prefix))).toBeNull()
  })
  test('rejects forged or out-of-order actions and oversized transcripts', () => {
    for (const bad of [
      { kind: 'battle' },
      { kind: 'next' },
      { kind: 'sell', id: 'p999' },
      { kind: 'recruit', index: 99 },
      { kind: 'recruit', index: 1.5 },
      { kind: 'place', id: 'p0', position: { col: 99, row: 3 } },
      { kind: 'place', id: 'p0', position: { col: 0, row: 0 } },
      { kind: 'place', id: 'p0', position: undefined },
      { kind: 'unknown' },
      { kind: 'recruit', index: '0' },
    ]) {
      expect(
        replayChess(round, started, proof([bad as ChessAction])),
      ).toBeNull()
    }
    expect(
      replayChess(
        round,
        started,
        proof(
          Array.from({ length: CHESS_MAX_ACTIONS + 1 }, () => ({
            kind: 'reroll',
          })),
        ),
      ),
    ).toBeNull()
    expect(
      replayChess(round, started, { ...proof(prefix), version: 2 }),
    ).toBeNull()
    expect(
      replayChess(round, started, { ...proof(prefix), abandoned: false }),
    ).toBeNull()
  })
  test('complete loss is verified but cannot become a victory or continue', () => {
    let actions: ChessAction[] = [
      { kind: 'recruit', index: 1 },
      { kind: 'place', id: 'p0', position: { col: 2, row: 5 } },
    ]
    let restored = replayChess(round, started, proof(actions))!
    while (restored.run.phase !== 'complete') {
      actions = [
        ...actions,
        { kind: restored.run.phase === 'prepare' ? 'battle' : 'next' },
      ]
      restored = replayChess(round, started, proof(actions))!
    }
    expect(restored.run.lives).toBe(0)
    expect(
      getVerifiedChessResult(round, started, proof(actions), false)?.status,
    ).toBe('lost')
    expect(
      getVerifiedChessResult(round, started, proof(actions), true),
    ).toBeNull()
    expect(
      replayChess(round, started, proof([...actions, { kind: 'next' }])),
    ).toBeNull()
  })
})

import winningActions from './fixtures/auto-chess-winning-actions.json'
test('the first practice seed has a legal perfect eight-round victory', () => {
  const round = createChessRound(42, true),
    startTime = 5678
  const proof: ChessProof = {
    kind: 'auto-chess',
    version: 1,
    startTime,
    actions: winningActions as ChessAction[],
  }
  const replay = replayChess(round, startTime, proof)!
  expect(replay.run.phase).toBe('complete')
  expect(replay.run.wins).toBe(8)
  expect(replay.run.lives).toBe(3)
  expect(getVerifiedChessResult(round, startTime, proof, true)).toEqual({
    status: 'won',
    score: 8,
    round: 8,
  })
  expect(getVerifiedChessResult(round, startTime, proof, false)).toBeNull()
})

describe('Auto Chess academy V2', () => {
  const academy = { ruleset: 'academy' as const, tutorial: true }
  test('authored configuration is frozen; Endless continues beyond the eight-round tournament', () => {
    const custom = {
      ...academy,
      rounds: 5,
      startingCoins: 8,
      startingLives: 2,
      initialCapacity: 2,
      maxCapacity: 4,
      difficulty: 1.4,
    }
    const round = createChessRound(7, true, custom)
    const proof: ChessProof = {
      kind: 'auto-chess',
      version: 2,
      startTime: 3,
      actions: [],
    }
    const run = replayChess(round, 3, proof)!.run
    expect([
      run.coins,
      run.lives,
      run.capacity,
      chessMaxCapacity(run),
      chessRoundLimit(run),
    ]).toEqual([8, 2, 2, 4, 5])
    expect(
      replayChess(
        { ...round, rules: { ...custom, initialCapacity: 5 } },
        3,
        proof,
      ),
    ).toBeNull()
    const infinite = newChessRun(7, false, {
      ruleset: 'endless',
      tutorial: false,
    })
    const atEight = finishChess(
      { ...infinite, phase: 'battle', round: 8 },
      'win',
    )
    expect(atEight.phase).toBe('result')
    const atNine = nextChessRound(atEight)
    expect(atNine.round).toBe(9)
    expect(
      chessPreviewUnits({ ...infinite, round: 12 }).filter(
        (u) => u.side === 'enemy',
      ).length,
    ).toBe(6)
    expect(
      finishChess({ ...infinite, phase: 'battle', round: 100 }, 'win').phase,
    ).toBe('complete')
    expect(
      finishChess({ ...infinite, phase: 'battle', round: 12, lives: 1 }, 'loss')
        .phase,
    ).toBe('complete')
  })
  test('expanded catalogue resolves all forms and covers all eighteen signature types', () => {
    expect(ACADEMY_FAMILIES.length).toBe(45)
    const signatureTypes = new Set<string>()
    for (const family of ACADEMY_FAMILIES)
      for (const rank of [1, 2, 3]) {
        const form = chessForm(family.id, rank)
        signatureTypes.add(
          chessSignatureType({
            id: 'p0',
            family: family.id,
            rank,
            position: null,
          }),
        )
        for (const type of form.types)
          expect(CHESS_POWERS[type.toLowerCase()]).toBeDefined()
      }
    expect(signatureTypes.size).toBe(18)
  })
  test('safe first shop, automatic deployment, six-copy evolution, and fair resale', () => {
    let run = newChessRun(41923, true, academy)
    expect(run.coins).toBe(14)
    expect(chessRefreshCost(run)).toBe(0)
    for (const i of [0, 2, 4]) run = recruitChess(run, i)
    expect(chessTeam(run)).toHaveLength(1)
    expect(chessTeam(run)[0]?.rank).toBe(2)
    expect(run.lastEvolution).toBe('Charmeleon')
    expect(chessTeam(run)[0]?.position).toEqual({ col: 2, row: 4 })
    run = recruitChess(run, 1)
    run = recruitChess(run, 3)
    expect(chessTeam(run)).toHaveLength(3)
    const coins = run.coins
    run = rerollChess(run)
    expect(run.coins).toBe(coins)
    expect(chessRefreshCost(run)).toBe(1)
    expect(rerollChess(run).coins).toBe(coins - 1)
    // Inject a valid shop to isolate the combine rule; all actual replays obtain
    // offers from the seeded shop, not from client-submitted state.
    for (let i = 0; i < 3; i++)
      run = recruitChess({ ...run, coins: 20, shop: ['charmander'] }, 0)
    const evolved = run.pieces.find((p) => p.family === 'charmander')!
    expect(evolved.rank).toBe(3)
    expect(evolved.position).toEqual({ col: 2, row: 4 })
    expect(chessSellValue(evolved, run)).toBe(11)
    const selected = chessTeam(run)[0]!
    run = placeChess(run, selected.id, null)
    const filled = fillChessTeam(run)
    expect(chessTeam(filled)).toHaveLength(3)
    expect(fillChessTeam(filled)).toBe(filled)
    expect(chessMaxCapacity(run)).toBe(6)
  })
  test('shop matching, preview and opponent variation are deterministic; rarity unlocks later', () => {
    const run = newChessRun(31, false, { ...academy, tutorial: false })
    expect(run.shop.every((id) => CHESS_FAMILY_MAP.get(id!)!.cost <= 2)).toBe(
      true,
    )
    const recruited = recruitChess(run, 0)
    const rerolled = rerollChess(recruited)
    expect(rerolled.shop[1]).toBe(recruited.pieces[0]?.family)
    expect(rerollChess(recruited)).toEqual(rerolled)
    expect(chessEnemyPieces(8, run)).toEqual(chessEnemyPieces(8, rerolled))
    const formations = new Set(
      Array.from({ length: 12 }, (_, i) =>
        JSON.stringify(
          chessEnemyPieces(
            8,
            newChessRun(i + 1, false, { ...academy, tutorial: false }),
          ),
        ),
      ),
    )
    expect(formations.size).toBeGreaterThan(3)
    for (let round = 1; round <= 100; round++) {
      const enemies = chessEnemyPieces(round, run)
      expect(new Set(enemies.map((p) => JSON.stringify(p.position))).size).toBe(
        enemies.length,
      )
      expect(enemies.every((p) => p.position!.row < 3 && p.rank <= 3)).toBe(
        true,
      )
    }
  })
  test('signature mechanics resolve on third attack, status/heal/shields are bounded', () => {
    // A durable target and charged attacker isolate each signature in one tick.
    const powers = new Map<
      string,
      ReturnType<typeof chessPreviewUnits>[number]
    >()
    for (const family of ACADEMY_FAMILIES)
      for (const rank of [1, 2, 3]) {
        const p = {
          id: 'p0',
          family: family.id,
          rank,
          position: { col: 2, row: 3 },
        }
        const unit = chessPreviewUnits({
          ...newChessRun(12, true, academy),
          pieces: [p],
        })[0]!
        powers.set(unit.signatureType!, unit)
      }
    for (const [type, attacker] of powers) {
      const enemy = {
        ...attacker,
        id: 'e0',
        side: 'enemy' as const,
        position: { col: 2, row: 2 },
        hp: 9999,
        maxHp: 9999,
        damage: 1,
        cooldown: 8,
        charge: 0,
      }
      const second = { ...enemy, id: 'e1', position: { col: 3, row: 2 } }
      const friend = {
        ...attacker,
        id: 'p1',
        position: { col: 3, row: 3 },
        hp: 10,
        maxHp: 200,
        cooldown: 99,
        charge: 0,
      }
      const initial = {
        academy: true as const,
        units: [
          { ...attacker, cooldown: 0, charge: 2, synergy: 2 },
          friend,
          enemy,
          second,
        ],
        beat: 0,
        strikes: [],
        result: null,
      }
      const next = tickChess(initial)
      expect(next).toEqual(tickChess(initial))
      expect(
        next.strikes.some((s) => s.power === CHESS_POWERS[type]!.name),
      ).toBe(true)
      expect(next.units[0]?.charge).toBe(0)
      if (type === 'grass' || type === 'fairy')
        expect(next.units[1]!.hp).toBeGreaterThan(10)
      if (type === 'steel') expect(next.units[1]!.shield).toBeGreaterThan(0)
      if (type === 'rock') expect(next.units[0]!.shield).toBeGreaterThan(0)
      if (type === 'fire' || type === 'poison')
        expect(next.units[2]!.dot?.ticks).toBe(5)
      if (type === 'electric' || type === 'ground' || type === 'water')
        expect(next.units[3]!.hp).toBeLessThan(9999)
      if (type === 'ice') expect(next.units[2]!.cooldown).toBeGreaterThan(7)
      expect(
        next.units.every(
          (u) =>
            u.hp >= 0 &&
            u.hp <= u.maxHp &&
            (u.shield ?? 0) <= Math.round(u.maxHp * 0.45),
        ),
      ).toBe(true)
    }
  })
  test('v2 replay freezes rules, supports resume and rejects mismatched versions', () => {
    const round = createChessRound(42, true, academy)
    const proof: ChessProof = {
      kind: 'auto-chess',
      version: 2,
      startTime: 123,
      actions: [
        { kind: 'recruit', index: 0 },
        { kind: 'recruit', index: 2 },
        { kind: 'recruit', index: 4 },
        { kind: 'recruit', index: 1 },
        { kind: 'recruit', index: 3 },
        { kind: 'battle' },
      ],
    }
    const result = replayChess(round, 123, proof)!
    expect(result.run.lastResult).toBe('win')
    expect(result.run.wins).toBe(1)
    expect(result.run.phase).toBe('result')
    expect(replayChess(round, 123, { ...proof, version: 1 })).toBeNull()
    expect(replayChess(createChessRound(42, true), 123, proof)).toBeNull()
    expect(getVerifiedChessResult(round, 123, proof, true)).toBeNull()
    expect(
      getVerifiedChessResult(round, 123, { ...proof, abandoned: true }, false)
        ?.status,
    ).toBe('lost')
    expect(
      chessRoundLimit(
        newChessRun(42, false, { ruleset: 'endless', tutorial: false }),
      ),
    ).toBe(100)
    const short = createChessRound(42, true, { ...academy, rounds: 1 })
    expect(getVerifiedChessResult(short, 123, proof, true)?.status).toBe('won')
    expect(
      replayChess(
        { ...round, rules: { ...academy, rounds: 1000 } },
        123,
        proof,
      ),
    ).toBeNull()
  })
  test.each([false, true])(
    'simple purchase-and-deploy strategy reliably survives early rounds; later fights remain challenging (generated=%s)',
    (generated) => {
      const attempts = Array.from({ length: 40 }, (_, i) => {
        let run = newChessRun((i + 1) * 7919, false, {
          ...academy,
          tutorial: false,
          ...(generated
            ? { roster: { mode: 'random' as const, size: 36 } }
            : {}),
        })
        const wins: boolean[] = []
        while (run.phase !== 'complete') {
          if (
            run.round > 1 &&
            run.capacity < chessMaxCapacity(run) &&
            run.coins >= chessCapacityCost(run) + 3 &&
            chessTeam(run).length >= run.capacity
          )
            run = expandChess(run)
          run = fillChessTeam(run)
          let refreshed = false
          for (let n = 0; n < 40; n++) {
            const index = run.shop.findIndex(
              (id, i) =>
                !!id &&
                !run.pieces.some((p) => p.family === id && p.rank === 3) &&
                (chessTeam(run).length < run.capacity ||
                  chessBench(run).length < 3 ||
                  run.pieces.some((p) => p.family === id)) &&
                recruitChess(run, i) !== run,
            )
            if (index >= 0) {
              run = fillChessTeam(recruitChess(run, index))
              continue
            }
            if (refreshed) break
            refreshed = true
            run = rerollChess(run)
          }
          const started = startChess(run)!
          let combat = started.combat
          while (!combat.result) combat = tickChess(combat)
          wins.push(combat.result === 'win')
          run = finishChess(started.run, combat.result)
          if (run.phase !== 'complete') run = nextChessRound(run)
        }
        return { wins, clear: run.lives > 0 }
      })
      expect(
        attempts.filter((a) => a.wins[0] && a.wins[1]).length,
      ).toBeGreaterThanOrEqual(36)
      expect(attempts.filter((a) => a.clear).length).toBeGreaterThanOrEqual(24)
      expect(attempts.filter((a) => a.wins[7]).length).toBeLessThan(36)
    },
  )
})

describe('Candy and Catalyst Auto Chess progression', () => {
  const settings = {
    ruleset: 'academy' as const,
    tutorial: true,
    progression: 'items' as const,
    roster: { mode: 'fixed' as const, familyIds: ['133', '7', '92', '150'] },
  }
  test('new Academy and Endless recruit only 695 eligible unevolved forms; legacy all-rosters still contain 1420', () => {
    const cfg = autoChessGames[0]!.settings.autoChess
    expect(cfg.progression).toBe('items')
    const round = createChessRound(42, true, cfg)
    expect(cfg.roster?.recruitment).toBe('unevolved')
    expect(round.roster).toHaveLength(695)
    expect(generateChessRoster(42,{mode:'all'})).toHaveLength(1420)
    expect(validChessRosterSnapshot({mode:'all'},generateChessRoster(42,{mode:'all'}))).toBe(true)
    expect(
      new Set(
        round.roster!.map((id) => getGeneratedChessFamily(id)!.startFormId),
      ).size,
    ).toBe(695)
    const run = newChessRun(
      round.seed,
      round.tutorial,
      round.rules,
      round.roster,
    )
    expect(new Set(run.shop).size).toBe(5)
    expect(run.itemShop).toEqual(['rare-candy', 'evolution-catalyst'])
    const pool = new Set(run.roster)
    expect(run.shop.every((id) => pool.has(id!))).toBe(true)
    for (const n of [1, 4, 8, 50, 100])
      expect(
        chessEnemyPieces(n, run).every(
          (p) => pool.has(p.family) && p.level! >= 1 && p.level! <= 5,
        ),
      ).toBe(true)
    expect(rerollChess(run)).toEqual(rerollChess(run))
    expect(rerollChess(run).coins).toBe(run.coins)
    expect(validateGameItem(autoChessGames[0]!).success).toBe(true)
    expect(validateGameItem(autoChessGames[1]!).success).toBe(true)
    expect(
      validateGameItem({
        ...autoChessGames[0],
        settings: { autoChess: { ...cfg, progression: 'merge' } },
      }).success,
    ).toBe(false)
  })
  test('all shop refreshes and configured rosters exclude evolved species and battle transformations', () => {
    const evolved=new Set(Object.values(EVOLUTIONS).flat().map(edge=>edge.speciesId))
    const config={mode:'all' as const,recruitment:'unevolved' as const}
    const ids=generateChessRoster(11,config)
    const allowed=new Set(ids.map(id=>getGeneratedChessFamily(id)!.startFormId))
    for(const species of allPokemon) for(const form of species.forms) {
      const eligible=!evolved.has(species.id)&&species.id!==292&&!/^(Mega|Gigantamax|Primal Reversion|Eternamax)/i.test(form.form)
      expect(allowed.has(form.id)).toBe(eligible)
      expect(isUnevolvedChessRecruit(form.id)).toBe(eligible)
    }
    for(const id of ['1','172','133','132','150','131'])expect(allowed.has(id)).toBe(true)
    for(const id of ['2','3','25','26','135','292','700'])expect(allowed.has(id)).toBe(false)
    expect(validChessRoster({mode:'fixed',recruitment:'unevolved',familyIds:['3']})).toBe(false)
    expect(validChessRoster({mode:'fixed',familyIds:['3']})).toBe(true)
    const random={mode:'random' as const,size:36,recruitment:'unevolved' as const}
    for(let seed=1;seed<=24;seed++){
      const roster=generateChessRoster(seed*7919,random)
      expect(validChessRosterSnapshot(random,roster)).toBe(true)
      expect(roster.every(id=>allowed.has(getGeneratedChessFamily(id)!.startFormId))).toBe(true)
      let run=newChessRun(seed*7919,true,autoChessGames[0]!.settings.autoChess)
      for(let i=0;i<6;i++){
        expect(run.shop.every(id=>id===null||allowed.has(getGeneratedChessFamily(id)!.startFormId))).toBe(true)
        run=rerollChess({...run,coins:30,round:i+1})
      }
    }
    const forged=[...ids]
    forged[0]=generateChessRoster(11,{mode:'fixed',familyIds:['3']})[0]!
    expect(validChessRosterSnapshot(config,forged)).toBe(false)
    const fixed={...settings,roster:{mode:'fixed' as const,recruitment:'unevolved' as const,familyIds:['4']}}
    let run=newChessRun(42,true,fixed)
    run=recruitChess(run,0)
    const piece=run.pieces[0]!
    run=buyChessItem(run,1,piece.id,'5')
    expect(chessPieceForm(run.pieces[0]!).id).toBe('5')
    run=buyChessItem({...run,itemShop:[null,'evolution-catalyst'],coins:20},1,piece.id,'6')
    expect(chessPieceForm(run.pieces[0]!).id).toBe('6')
    expect(chessEvolutionOptions(run.pieces[0]!)).toHaveLength(0)
    expect(run.shop.every(id=>!id||CHESS_FAMILY_MAP.get(id)!.forms[0]==='4')).toBe(true)
  })
  test('Candy powers up a Pokémon to level five, duplicates never merge, Catalyst retains level and permits branches', () => {
    let run = newChessRun(42, true, {
      ...settings,
      roster: { mode: 'fixed', familyIds: ['133'] },
    })
    for (const i of [0, 1, 2]) run = recruitChess(run, i)
    expect(run.pieces.length).toBe(3)
    expect(run.pieces.every((p) => p.level === 1 && p.rank === 1)).toBe(true)
    const p = run.pieces[0]!,
      pos = p.position
    const startHp = chessUnit(p, 'player').maxHp
    run = buyChessItem(run, 0, p.id)
    expect(run.pieces[0]!.level).toBe(2)
    expect(chessUnit(run.pieces[0]!, 'player').maxHp).toBeGreaterThan(startHp)
    expect(run.itemShop![0]).toBeNull()
    expect(buyChessItem(run, 0, p.id)).toBe(run)
    expect(chessEvolutionOptions(run.pieces[0]!)).toHaveLength(8)
    expect(buyChessItem(run, 1, p.id, '150')).toBe(run)
    run = buyChessItem(run, 1, p.id, '700')
    expect(chessPieceForm(run.pieces[0]!).id).toBe('700')
    expect(run.pieces[0]!.level).toBe(2)
    expect(run.pieces[0]!.position).toEqual(pos!)
    expect(run.lastEvolution).toBe('Sylveon')
    expect(canUseChessItem(run.pieces[0]!, 'evolution-catalyst')).toBe(false)
    for (let level = 3; level <= 5; level++) {
      // Restore a sold Candy offer to isolate the legal purchase/cap rule.
      const before = {
        ...run,
        coins: 20,
        itemShop: ['rare-candy', null] as const as ChessRun['itemShop'],
      }
      const hp = chessUnit(before.pieces[0]!, 'player').maxHp
      run = buyChessItem(before, 0, p.id)
      expect(run.pieces[0]!.level).toBe(level)
      expect(chessUnit(run.pieces[0]!, 'player').maxHp).toBeGreaterThan(hp)
      expect(run.coins).toBe(20 - CHESS_ITEM_COST['rare-candy'])
    }
    const capped = {
      ...run,
      itemShop: ['rare-candy', null] as ChessRun['itemShop'],
    }
    expect(buyChessItem(capped, 0, p.id)).toBe(capped)
    expect(chessSellValue(run.pieces[0]!, run)).toBe(1)
  })
  test('every form can level from one to five; standalone and legendary upgrades never require catalysts', () => {
    for (const species of allPokemon)
      for (const form of species.forms) {
        const one = generatedItemChessStats(form, 1),
          five = generatedItemChessStats(form, 5)
        expect(five.maxHp).toBeGreaterThan(one.maxHp)
        expect(five.damage).toBeGreaterThan(one.damage)
      }
    let run = newChessRun(42, true, {
      ...settings,
      roster: { mode: 'fixed', familyIds: ['150'] },
    })
    run = recruitChess(run, 0)
    const p = run.pieces[0]!
    expect(canUseChessItem(p, 'rare-candy')).toBe(true)
    expect(canUseChessItem(p, 'evolution-catalyst')).toBe(false)
    expect(buyChessItem(run, 1, p.id, '151')).toBe(run)
  })
  test('item purchases replay deterministically and reject invalid, unaffordable or spent offers', () => {
    const round = createChessRound(42, true, {
      ...settings,
      roster: { mode: 'fixed', familyIds: ['133'] },
    })
    const proof: ChessProof = {
      kind: 'auto-chess',
      version: 2,
      startTime: 111,
      actions: [
        { kind: 'recruit', index: 0 },
        { kind: 'item', index: 0, id: 'p0' },
        { kind: 'item', index: 1, id: 'p0', targetFormId: '700' },
      ],
    }
    const restored = replayChess(round, 111, proof)!
    expect(chessPieceForm(restored.run.pieces[0]!).id).toBe('700')
    expect(restored.run.pieces[0]!.level).toBe(2)
    expect(replayChess(round, 111, proof)).toEqual(restored)
    for (const bad of [
      { kind: 'item', index: 0, id: 'p0' },
      { kind: 'item', index: 1, id: 'p0', targetFormId: '150' },
      { kind: 'item', index: 3, id: 'p0' },
    ] as ChessAction[]) {
      expect(
        replayChess(round, 111, { ...proof, actions: [...proof.actions, bad] }),
      ).toBeNull()
    }
    expect(
      replayChess(round, 111, {
        ...proof,
        actions: [
          { kind: 'recruit', index: 0 },
          { kind: 'item', index: 0, id: 'p0', targetFormId: '700' },
        ],
      }),
    ).toBeNull()
    const broke = {
      ...restored.run,
      coins: 0,
      itemShop: ['rare-candy', null] as ChessRun['itemShop'],
    }
    expect(buyChessItem(broke, 0, 'p0')).toBe(broke)
    const battle = {
      ...restored.run,
      phase: 'battle' as const,
      itemShop: ['rare-candy', null] as ChessRun['itemShop'],
    }
    expect(buyChessItem(battle, 0, 'p0')).toBe(battle)
    expect(
      getVerifiedChessResult(round, 111, { ...proof, abandoned: true }, false)
        ?.status,
    ).toBe('lost')
  })
})

for(const recruitment of [undefined,'unevolved'] as const)test(`item progression ${recruitment??'legacy all'} balances opening rounds and later difficulty`, () => {
  const attempts = Array.from({ length: 40 }, (_, i) => {
    let run = newChessRun((i + 1) * 7919, false, {
      ruleset: 'academy',
      tutorial: false,
      progression: 'items',
      roster: { mode: 'all', ...(recruitment?{recruitment}:{}) },
    })
    const wins: boolean[] = []
    while (run.phase !== 'complete') {
      if (
        run.round > 1 &&
        run.capacity < chessMaxCapacity(run) &&
        run.coins >= chessCapacityCost(run) + 3 &&
        chessTeam(run).length >= run.capacity
      )
        run = expandChess(run)
      run = fillChessTeam(run)
      for (let refresh = 0; refresh < 2; refresh++) {
        while (chessTeam(run).length < run.capacity) {
          const index = run.shop.findIndex(
            (id) => !!id && CHESS_FAMILY_MAP.get(id)!.cost <= run.coins,
          )
          if (index < 0) break
          const next = recruitChess(run, index)
          if (next === run) break
          run = fillChessTeam(next)
        }
        for (const [index, item] of (run.itemShop ?? []).entries()) {
          if (!item) continue
          const target = chessTeam(run).find((p) => canUseChessItem(p, item))
          if (!target) continue
          run = buyChessItem(
            run,
            index,
            target.id,
            item === 'evolution-catalyst'
              ? chessEvolutionOptions(target)[0]
              : undefined,
          )
        }
        if (refresh === 0 && run.coins >= 2) run = rerollChess(run)
      }
      const started = startChess(run)!
      let combat = started.combat
      while (!combat.result) combat = tickChess(combat)
      wins.push(combat.result === 'win')
      run = finishChess(started.run, combat.result)
      if (run.phase !== 'complete') run = nextChessRound(run)
    }
    return {
      wins,
      clear: run.lives > 0,
      level5: chessTeam(run).some((p) => p.level === 5),
    }
  })
  expect(
    attempts.filter((a) => a.wins[0] && a.wins[1]).length,
  ).toBeGreaterThanOrEqual(36)
  expect(attempts.filter((a) => a.clear).length).toBeGreaterThanOrEqual(28)
  expect(attempts.filter((a) => a.wins[7]).length).toBeLessThan(36)
  expect(attempts.filter((a) => a.level5).length).toBeGreaterThanOrEqual(36)
})
