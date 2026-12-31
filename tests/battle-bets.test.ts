import { describe, expect, test } from 'bun:test'
import { resolvePvpTurn } from '@/app/(frontend)/game/battles/pvp/resolution'
import { battleBetsGames } from '@/data/games/battle-bets'
import {
  getBattleBetsRoster,
  shortlistBattleBetsTeams,
  createBattleBetsFixture,
} from '@/utilities/battle-bets-matchmaking'
import { getPokemonSpecies, getPokemonForm } from '@/utilities/pokemon/pokedex'
import { getPersistentPokemonId } from '@/utilities/battle/pokemon-metrics'
import {
  calculateBattleBetsDecimalOdds,
  calculateBattleBetsPayout,
  calculateBattleBetsFixedPayout,
  calculateBattleBetsSettlement,
  getBattleBetsFallbackWinner,
  mirrorBattleBetsBattleState,
} from '@/utilities/battle-bets'
import { makePvpBattleState } from './helpers/battle-fixtures'

describe('Battle Bets', () => {
  test('authors the classic roster, bounded search and fixed gross return without a buy-in', () => {
    expect(battleBetsGames[0].settings).toEqual({
      fixedOdds: 1.85,
      minimumBaseStatTotal: 450,
      maximumSpeciesId: 386,
      matchmakingSimulationBudget: 48,
    })
  })

  test('the shared classic pool contains exactly 140 eligible canonical species', () => {
    const roster = getBattleBetsRoster(450, 386)
    expect(roster).toHaveLength(140)
    expect(new Set(roster.map((p) => p.speciesId)).size).toBe(140)
    for (const p of roster) {
      const species = getPokemonSpecies(p.speciesId)!
      const form = getPokemonForm(p.formId)!
      expect(p.speciesId).toBeLessThanOrEqual(386)
      expect(p.formId).toBe(String(p.speciesId))
      expect(species.is_legendary || species.is_mythical).toBe(false)
      expect(
        Object.values(form.stats).reduce((sum, n) => sum + n, 0),
      ).toBeGreaterThanOrEqual(450)
    }
    expect(roster.some((p) => p.speciesId === 376)).toBe(true)
    expect(roster.some((p) => p.speciesId === 10)).toBe(false)
  })

  test('analytic shortlist creates six distinct eligible Pokémon and spectator IDs are not persistent', () => {
    const roster = getBattleBetsRoster()
    let seed = 42
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    const candidates = shortlistBattleBetsTeams({ pokemonPool: roster, random })
    expect(candidates.length).toBeGreaterThan(4)
    for (const candidate of candidates) {
      expect(candidate.teams.map((t) => t.length)).toEqual([3, 3])
      expect(new Set(candidate.teams.flat().map((p) => p.formId)).size).toBe(6)
    }
    const fixture = createBattleBetsFixture({
      pokemonPool: roster,
      inventory: {},
      random,
      teams: candidates[0].teams,
      balanceRoster: true,
    })!
    expect(fixture.playerTrainerItems).toEqual(fixture.enemyTrainerItems)
    expect(
      [
        ...fixture.battleState.playerTeam,
        ...fixture.battleState.enemyTeam,
      ].every((p) => getPersistentPokemonId(p) === null),
    ).toBe(true)
  })

  test('fixed gross return is exact, whole-token and zero for a loss', () => {
    expect(calculateBattleBetsFixedPayout({ stake: 100, fixedOdds: 1.85 })).toBe(185)
    expect(calculateBattleBetsFixedPayout({ stake: 101, fixedOdds: 1.85 })).toBe(186)
    expect(calculateBattleBetsFixedPayout({ stake: 100, fixedOdds: 1.85, won: false })).toBe(0)
    // Existing sessions retain their previously quoted 1.5x return.
    expect(calculateBattleBetsFixedPayout({ stake: 100, fixedOdds: 1.5 })).toBe(
      150,
    )
    expect(calculateBattleBetsFixedPayout({ stake: 101, fixedOdds: 1.5 })).toBe(
      151,
    )
    expect(
      calculateBattleBetsFixedPayout({
        stake: 100,
        fixedOdds: 1.5,
        won: false,
      }),
    ).toBe(0)
    expect(calculateBattleBetsFixedPayout({ stake: -1, fixedOdds: 1.5 })).toBe(
      0,
    )
  })

  test('prices a winning stake as a gross decimal-odds return', () => {
    expect(
      calculateBattleBetsDecimalOdds({
        selectedProbability: 0.725,
        houseEdge: 0.05,
      }),
    ).toBeCloseTo(1.3103448276)
    expect(
      calculateBattleBetsPayout({
        stake: 100,
        selectedProbability: 0.725,
        houseEdge: 0.05,
      }),
    ).toBe(131)
    expect(
      calculateBattleBetsPayout({
        stake: 25,
        selectedProbability: 0.5,
        houseEdge: 0.05,
      }),
    ).toBe(47)
    expect(
      calculateBattleBetsPayout({
        stake: 500,
        selectedProbability: 0.25,
        houseEdge: 0.05,
      }),
    ).toBe(1900)
    expect(
      calculateBattleBetsPayout({
        stake: 25,
        selectedProbability: 0,
        houseEdge: 0.05,
      }),
    ).toBe(0)
  })

  test('never pays out when the backed team loses', () => {
    expect(
      calculateBattleBetsSettlement({
        won: false,
        stake: 1000,
        selectedProbability: 0.25,
        houseEdge: 0.05,
      }),
    ).toBe(0)
  })

  test('can orient the backed opponent as the player-side battle team', () => {
    const state = makePvpBattleState()
    state.playerName = 'Rocket Grunt F'
    state.enemyName = 'Rocket Grunt M'
    state.playerTrainer = { name: 'Rocket Grunt F' }
    state.enemyTrainer = { name: 'Rocket Grunt M' }

    const mirrored = mirrorBattleBetsBattleState(state)

    expect(mirrored.playerTeam).toBe(state.enemyTeam)
    expect(mirrored.enemyTeam).toBe(state.playerTeam)
    expect(mirrored.playerName).toBe('Rocket Grunt M')
    expect(mirrored.playerTrainer?.name).toBe('Rocket Grunt M')
  })

  test('uses remaining team HP to decide a turn-cap result', () => {
    expect(
      getBattleBetsFallbackWinner({
        femaleRemainingHp: 180,
        femaleMaximumHp: 300,
        maleRemainingHp: 120,
        maleMaximumHp: 300,
      }),
    ).toBe('female')
    expect(
      getBattleBetsFallbackWinner({
        femaleRemainingHp: 100,
        femaleMaximumHp: 200,
        maleRemainingHp: 150,
        maleMaximumHp: 300,
        random: () => 0.9,
      }),
    ).toBe('male')
  })

  test('headless preview skips only presentation, not authoritative battle outcomes', async () => {
    const initial = makePvpBattleState()
    const oldRandom = Math.random
    try {
      const makeRandom = () => {
        let seed = 91
        return () => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
          return seed / 4294967296
        }
      }
      const p1 = { stance: 'power' as const, attackType: 'normal' }
      const p2 = { stance: 'speed' as const, attackType: 'normal' }
      let random = makeRandom()
      Math.random = random
      const visible = await resolvePvpTurn(structuredClone(initial), p1, p2, {
        persist: false,
        random,
      })
      random = makeRandom()
      Math.random = random
      const headless = await resolvePvpTurn(structuredClone(initial), p1, p2, {
        persist: false,
        random,
        headless: true,
      })
      expect(headless.presentation).toBeUndefined()
      const { presentation: _presentation, ...visibleState } = visible
      const { presentation: _headlessPresentation, ...headlessState } = headless
      expect(headlessState).toEqual(visibleState)
    } finally {
      Math.random = oldRandom
    }
  })

  test('supports a read-only spectator item turn without attacking', async () => {
    const state = makePvpBattleState()
    const femaleHp = state.playerTeam[0].currentHp

    const resolved = await resolvePvpTurn(
      state,
      {
        stance: 'tech',
        skipAction: true,
        spectatorMessage: 'Rocket Grunt F used a Super Potion on P1 Mon!',
      },
      { stance: 'speed', attackType: 'normal' },
      { persist: false, random: () => 0.99 },
    )

    expect(resolved.history[0]?.message).toContain(
      'Rocket Grunt F used a Super Potion',
    )
    expect(resolved.playerTeam[0].currentHp).toBeLessThan(femaleHp)
    expect(resolved.enemyTeam[0].currentHp).toBe(resolved.enemyTeam[0].maxHp)
  })

  test('does not attack a Pokemon that has fainted before combat', async () => {
    const state = makePvpBattleState()
    state.playerTeam = [state.playerTeam[0]]
    state.enemyTeam = [state.enemyTeam[0]]
    state.playerTeam[0].currentHp = 0
    const maleHp = state.enemyTeam[0].currentHp

    const resolved = await resolvePvpTurn(
      state,
      {
        stance: 'tech',
        skipAction: true,
        spectatorMessage: 'The Pokemon fainted before combat.',
      },
      { stance: 'power', attackType: 'normal' },
      { persist: false, random: () => 0.99 },
    )

    expect(resolved.enemyTeam[0].currentHp).toBe(maleHp)
    expect(resolved.status).toBe('lost')
    expect(resolved.history[0]?.message).toContain('fainted before combat')
  })
})
