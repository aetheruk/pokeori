import { describe, expect, test } from 'bun:test'
import { buildBattleCaptureEncounter } from '@/app/(frontend)/game/battles/helpers/alpha-capture'
import { buildBattleWinRewards } from '@/app/(frontend)/game/battles/helpers/win-rewards'
import { route31Battles } from '@/data/battles/entries/route-31'
import { namedPokemon } from '@/data/named-pokemon'
import type { User } from '@/payload-types'
import {
  generateNamedPokemonStats,
  getNamedPokemonCandidates,
  isNaturalNamedPokemonSource,
  NAMED_POKEMON_LOCKS,
  rollNamedPokemon,
} from '@/utilities/pokemon/named-pokemon'
import { isPokemonNameLocked } from '@/utilities/pokemon/name-lock'
import { isPokemonReleaseLocked } from '@/utilities/pokemon/release-lock'
import { makeBattlePokemon, makePveBattleState } from './helpers/battle-fixtures'

const [jim] = namedPokemon
const target = { locationId: 'route-31-catch', speciesId: 69, formId: '69', rarity: 'normal', isAlpha: false } as const
const routeBattle = route31Battles.find(({ id }) => id === 'route-31-battle')!
const jimIdentity = { namedPokemonId: jim.id, name: jim.name, ...NAMED_POKEMON_LOCKS }

describe('Named Pokémon', () => {
  test('route, species, form and requirements gate an independent 1-in-16 roll', () => {
    expect(getNamedPokemonCandidates(target)).toEqual([jim])
    expect(getNamedPokemonCandidates({ ...target, locationId: 'route-31-battle' })).toEqual([jim])
    expect(getNamedPokemonCandidates({ ...target, locationId: 'route-30-catch' })).toEqual([])
    expect(getNamedPokemonCandidates({ ...target, speciesId: 10, formId: '10' })).toEqual([])
    expect(getNamedPokemonCandidates({ ...target, formId: '70' })).toEqual([])
    expect(getNamedPokemonCandidates({ ...target, rarity: 'shiny' })).toEqual([])
    expect(getNamedPokemonCandidates({ ...target, isAlpha: true })).toEqual([])
    expect(getNamedPokemonCandidates({ ...target, locationId: 'route-30-catch' }, [
      { ...jim, locationId: undefined, chance: 50 },
    ])).toHaveLength(1)
    expect(getNamedPokemonCandidates(target, [{ ...jim, locationId: 'route-31-battle' }])).toEqual([])
    expect(rollNamedPokemon([jim], () => false, () => { throw Error('Rolled while gated') })).toBeUndefined()
    expect(rollNamedPokemon([jim], () => true, () => 1 / 16)).toBeUndefined()
    expect(rollNamedPokemon([jim], () => true, () => 1 / 16 - 0.000001)?.id).toBe('rapid-jim')
    expect(isNaturalNamedPokemonSource({ category: 'Johto' }, true)).toBe(false)
    expect(isNaturalNamedPokemonSource({ category: 'Johto', isRandomEvent: true }, false)).toBe(false)
  })

  test('Jim uses the Speed EV cap, perfect Speed IV, random other IVs and Hasty', () => {
    const a = generateNamedPokemonStats(jim, 7, 40, () => 0.11)
    const b = generateNamedPokemonStats(jim, 7, 40, () => 0.61)
    expect(a.nature).toBe('hasty')
    expect(a.evs).toEqual({ hp: 0, attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 252 })
    expect(a.ivs.speed).toBe(31)
    expect(b.ivs.speed).toBe(31)
    expect(a.ivs.attack).not.toBe(b.ivs.attack)
    expect(isPokemonNameLocked(jimIdentity)).toBe(true)
    expect(isPokemonReleaseLocked(jimIdentity)).toBe(true)
  })

  test('a wild win gets five independent drop rolls and five times both kinds of XP', () => {
    const enemy = makeBattlePokemon({
      speciesId: 69, formId: '69', level: 32, currentHp: 0, ...jimIdentity,
    })
    const own = makeBattlePokemon({ id: 'own-pokemon', speciesId: 1, formId: '1' })
    const state = makePveBattleState({ status: 'won', isWildBattle: true, enemyTeam: [enemy], playerTeam: [own], playerParticipantIndexes: [0] })
    const user = { id: 'owner', skills: {} } as User
    const normal = buildBattleWinRewards({
      ...state, enemyTeam: [{ ...enemy, namedPokemonId: undefined }],
    }, user, routeBattle)
    const special = buildBattleWinRewards(state, user, routeBattle)
    for (const type of ['xp', 'pokemon_experience', 'pokemon_research_xp']) {
      const sum = (rewards: typeof normal) => rewards.filter((r) => r.type === type).reduce((n, r) => n + r.quantity, 0)
      expect(sum(normal)).toBeGreaterThan(0)
      expect(sum(special)).toBe(5 * sum(normal))
    }
    const roadDrop = { type: 'task_complete', targetId: 'route-31-road-to-violet-city', dropChance: 20 }
    expect(normal.filter((r) => r.targetId === roadDrop.targetId)).toHaveLength(1)
    expect(special.filter((r) => r.targetId === roadDrop.targetId)).toEqual(
      Array.from({ length: 5 }, () => expect.objectContaining(roadDrop)),
    )
    const notDefeated = buildBattleWinRewards({ ...state, enemyTeam: [{ ...enemy, currentHp: 1 }] }, user, routeBattle)
    expect(notDefeated.filter((r) => r.targetId === roadDrop.targetId)).toHaveLength(1)
  })

  test('the standard post-battle catch uses only the defeated named opponent', () => {
    const { messages: _, ...stats } = generateNamedPokemonStats(jim, 7, 40, () => 0.11)
    const snapshot = { ...stats, ...jimIdentity, speciesId: 69, formId: '69', level: 32, rarity: 'normal' } as const
    const named = makeBattlePokemon({ ...snapshot, currentHp: 0 })
    const won = makePveBattleState({
      status: 'won', isWildBattle: true, enemyTeam: [named], battleCapturePokemon: snapshot,
    })
    const capture = buildBattleCaptureEncounter(won, routeBattle, 'owner', 1000)
    expect(capture?.battleCapturePokemon).toEqual(snapshot)
    expect(capture?.alphaPokemon).toBeUndefined()
    expect(capture?.currentCatchRate).toBeGreaterThan(0)
    expect(buildBattleCaptureEncounter({
      ...won, enemyTeam: [{ ...named, namedPokemonId: undefined }],
    }, routeBattle, 'owner', 1000)).toBeNull()
  })
})
