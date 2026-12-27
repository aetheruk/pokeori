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
