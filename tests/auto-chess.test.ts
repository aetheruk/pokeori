import { describe, expect, test } from 'bun:test'
import {
  CHESS_FAMILIES,
  CHESS_RULES as R,
  chessForm,
} from '@/data/games/auto-chess'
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
