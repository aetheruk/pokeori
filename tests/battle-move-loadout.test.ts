import { describe, expect, test } from 'bun:test'
import { MOVES, getMove } from '@/data/moves'
import { allPokemon } from '@/data/pokemon'
import type { BattleAiProfileId } from '@/data/types'
import {
  canEnemyPokemonUseAiMove,
  getEnemyAiMoveIds,
  selectEnemyAiMoveLoadout,
  selectBattleMoveLoadoutFromCandidates,
} from '@/utilities/battle/enemy-ai'
import { getMoveLockMessage } from '@/utilities/battle/move-effects'
import type { BattlePokemon } from '@/utilities/battle/types'
import { makeBattlePokemon } from './helpers/battle-fixtures'

const authored = Object.values(MOVES).map((move) => ({
  move,
  learners: new Set(move.formId),
  excluded: new Set(move.excludedFormIds?.map(String)),
}))

// Reference implementation deliberately scans the authored catalogue in order,
// independent of the new reverse index. Sets just keep this regression fast.
function reference(
  pokemon: BattlePokemon,
  options: Parameters<typeof getEnemyAiMoveIds>[1] = {},
) {
  const result = new Set<string>()
  for (const id of pokemon.aiMoves ?? []) {
    const move = getMove(id)
    if (
      move &&
      !getMoveLockMessage(pokemon, id) &&
      canEnemyPokemonUseAiMove(pokemon, move, {
        ...options,
        manualAssignment: true,
      })
    ) {
      result.add(id)
    }
  }
  for (const { move, learners, excluded } of authored) {
    const hiddenPower =
      move.id === 'hidden-power' &&
      (options.profile === 'advanced' || options.profile === 'boss')
    if (
      !hiddenPower &&
      (!learners.has(pokemon.formId) || excluded.has(String(pokemon.formId)))
    )
      continue
    if (canEnemyPokemonUseAiMove(pokemon, move, options)) result.add(move.id)
  }
  return [...result]
}

describe('indexed battle move loadouts', () => {
  test('matches the full catalogue scan in authored order for every form across levels and modes', () => {
    const profiles: BattleAiProfileId[] = [
      'wild',
      'trainer',
      'advanced',
      'boss',
    ]
    let count = 0
    for (const species of allPokemon) {
      for (const form of species.forms) {
        for (let i = 0; i < profiles.length; i++) {
          const pokemon = makeBattlePokemon({
            formId: form.id,
            speciesId: species.id,
            level: [10, 35, 60, 100][i],
            types: form.types,
          })
          const options = {
            profile: profiles[i],
            isWildBattle: i === 0,
            doubleBattle: (count + i) % 2 === 0,
          }
          expect(getEnemyAiMoveIds(pokemon, options)).toEqual(
            reference(pokemon, options),
          )
        }
        count++
      }
    }
    expect(count).toBeGreaterThan(1000)
  }, 120_000)

  test('manual moves, duplicate IDs, unknown forms, and current status remain dynamic', () => {
    const pokemon = makeBattlePokemon({
      formId: 'missing-form',
      aiMoves: ['fire-blast', 'fire-blast', 'invalid', 'headbutt'],
      level: 100,
    })
    const options = { profile: 'boss' as const, doubleBattle: false }
    expect(getEnemyAiMoveIds(pokemon, options)).toEqual(
      reference(pokemon, options),
    )
    expect(
      getEnemyAiMoveIds(pokemon, options).filter((id) => id === 'fire-blast'),
    ).toHaveLength(1)
    pokemon.encoredMove = { moveId: 'headbutt', turnsRemaining: 2 }
    expect(getEnemyAiMoveIds(pokemon, options)).toEqual(
      reference(pokemon, options),
    )
    expect(getEnemyAiMoveIds(pokemon, options)).not.toContain('fire-blast')
    pokemon.encoredMove = undefined
    expect(getEnemyAiMoveIds(pokemon, options)).toContain('fire-blast')
    expect(
      getEnemyAiMoveIds(pokemon, { profile: 'wild', isWildBattle: true }),
    ).toEqual(reference(pokemon, { profile: 'wild', isWildBattle: true }))
  })

  test('caller-owned lists cannot poison subsequent selections and manual preferences retain their order', () => {
    const pokemon = makeBattlePokemon({
      formId: '6',
      types: ['fire', 'flying'],
      aiMoves: ['fire-blast', 'headbutt'],
    })
    const before = getEnemyAiMoveIds(pokemon)
    getEnemyAiMoveIds(pokemon).splice(0)
    expect(getEnemyAiMoveIds(pokemon)).toEqual(before)
    expect(
      selectEnemyAiMoveLoadout({
        enemyMon: pokemon,
        maxMoves: 2,
        random: () => 0,
      }),
    ).toEqual(before.slice(0, 2))
    const common = {
      self: pokemon,
      moveIds: ['fire-blast', 'fire-blast', 'headbutt', 'missing'],
      maxMoves: 4,
    }
    const result = selectBattleMoveLoadoutFromCandidates(common)
    expect(result).toEqual(
      selectBattleMoveLoadoutFromCandidates({
        ...common,
        moveIds: ['fire-blast', 'headbutt'],
      }),
    )
    expect(new Set(result).size).toBe(result.length)
  })
})

describe('shared callable move catalogue', () => {
  test('random move selection matches the original filtered ordering, including exclusions', async () => {
    const { getCallableAuthoredMoves, selectRandomCallableMove } = await import(
      '@/utilities/battle/callable-moves'
    )
    for (const source of [
      undefined,
      'metronome',
      'headbutt',
      'fire-blast',
      'missing',
    ]) {
      const expected = Object.values(MOVES).filter(
        (move) =>
          move.id !== source &&
          move.id !== 'metronome' &&
          !move.charged &&
          !move.recharge &&
          !move.continuous,
      )
      expect(getCallableAuthoredMoves(source).map((move) => move.id)).toEqual(
        expected.map((move) => move.id),
      )
      for (let i = 0; i < expected.length; i++) {
        const random = () => (i + 0.5) / expected.length
        expect(selectRandomCallableMove(source, random)?.id).toBe(
          expected[i].id,
        )
      }
      getCallableAuthoredMoves(source).splice(0)
      expect(getCallableAuthoredMoves(source)).toHaveLength(expected.length)
    }
  })
})
