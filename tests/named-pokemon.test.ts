import { describe, expect, test } from 'bun:test'
import { buildBattleCaptureEncounter } from '@/app/(frontend)/game/battles/helpers/alpha-capture'
import { buildBattleWinRewards } from '@/app/(frontend)/game/battles/helpers/win-rewards'
import { route31Battles } from '@/data/battles/entries/route-31'
import { rockTunnelBattles } from '@/data/battles/entries/rock-tunnel'
import { rockTunnelLocations } from '@/data/locations/entries/rock-tunnel'
import { namedPokemon, OLIGARCH_RON_ID, RAPID_JIM_ID, COCO_ID, getNamedPokemonInnateMoveIds } from '@/data/named-pokemon'
import { pewterCityTasks } from '@/data/tasks/entries/pewter-city'
import { getIcon } from '@/data/user/icons'
import type { User } from '@/payload-types'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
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
import { getMove } from '@/data/moves'
import { getAvailableMoveOptions, getAssignedMoveOptions, getBattleMoveOptions, validateAssignedMoveIds } from '@/utilities/pokemon/pokemon-moves'
import { selectEnemyAiMoveLoadout } from '@/utilities/battle/enemy-ai'
import { resolveDoublesTurn, validateDoublesActions, type DoublesAction } from '@/utilities/battle/doubles'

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

  test('Ron is a 1-in-64 full-size Alpha in all five Rock Tunnel pools in both modes', () => {
    const onix = { speciesId: 95, formId: '95', rarity: 'normal', isAlpha: false } as const
    const ids = [
      ...rockTunnelLocations.filter(({ encounters }) => encounters.some(({ speciesId }) => speciesId === 95)),
      ...rockTunnelBattles.filter(({ isWildBattle, enemyTeam }) =>
        isWildBattle && enemyTeam.some(({ speciesId }) => speciesId === 95)),
    ].map(({ id }) => id)
    expect(ids).toHaveLength(10)
    for (const locationId of ids) {
      const candidates = getNamedPokemonCandidates({ ...onix, locationId })
      expect(candidates.map(({ id }) => id)).toEqual([OLIGARCH_RON_ID])
      const below = rollNamedPokemon(candidates, () => true, () => 1 / 64 - 0.000001)!
      const stats = generateNamedPokemonStats(below, 88, 2100, () => 0.25)
      expect(below.isAlpha).toBe(true)
      expect(stats).toMatchObject({
        size: 'XXXL', height: 116.2, weight: 2772, nature: 'relaxed',
        ivs: { hp: 31, defense: 31 }, evs: { hp: 252, defense: 252 },
      })
      expect(rollNamedPokemon(candidates, () => true, () => 1 / 64)).toBeUndefined()
    }
    expect(getNamedPokemonCandidates({ ...onix, locationId: 'victory-road' })).toEqual([])
  })

  test('the hiker reunion only shows for Ron’s capture identity and grants the registered Onix icon', () => {
    const task = pewterCityTasks.find(({ id }) => id === 'pewter-ol-ron-returns')!
    const pokemon = makeBattlePokemon({ speciesId: 95, formId: '95', isAlpha: true, name: 'Oligarch Ron' })
    const completedTasks = [{ taskId: 'explore-pewter', count: 1, completedAt: '2026-12-12T12:00:00Z' }]
    const visible = (owned: RequirementData['pokemon']) => task.requirements.every((condition) =>
      checkRequirement({ pokemon: owned, completedTasks } as RequirementData, condition),
    )
    expect(visible([])).toBe(false)
    expect(visible([pokemon])).toBe(false)
    expect(visible([{ ...pokemon, namedPokemonId: OLIGARCH_RON_ID }])).toBe(true)
    expect(task.rewards).toEqual([{ type: 'icon', targetId: 'pokemon-95' }])
    expect(getIcon('pokemon-95')?.icon).toEqual({ type: 'pokemon', id: '95' })
    expect(task).toMatchObject({ subCategory: 'Pewter City', repeatable: false, icon: { type: 'trainer', id: 'hiker' } })
  })
})

describe('Named Pokémon innate moves', () => {
  const params = { pokemonTypes: ['grass', 'poison'], pokemonFormId: '69', pokemonLevel: 32, inventory: {} }
  const innate = 'extreme-speed'
  const named = { ...params, namedPokemonId: RAPID_JIM_ID }
  test('every configured innate move exists and is a player-usable special move', () => {
    for (const entry of namedPokemon) {
      const ids = getNamedPokemonInnateMoveIds(entry.id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const id of ids) {
        expect(getMove(id)).toBeDefined()
        expect(getMove(id)?.aiOnly).not.toBe(true)
        expect(getMove(id)?.manualOnly).not.toBe(true)
      }
    }
    expect(getNamedPokemonInnateMoveIds(RAPID_JIM_ID)).toEqual([innate])
  })
  test('Rapid Jim has Extreme Speed without a TM, independently of form and learn level', () => {
    for (const pokemonFormId of ['69', '70', '71']) {
      const identity = { ...named, pokemonFormId }
      expect(getAvailableMoveOptions({ ...identity, enforceLevel: true })).toContainEqual(
        expect.objectContaining({ id: innate, innate: true }),
      )
      expect(validateAssignedMoveIds({ ...identity, moveIds: [innate], maxAssignedMoves: 1 })).toEqual({
        success: true, moveIds: [innate],
      })
      expect(getAssignedMoveOptions({ ...identity, assignedMoves: [innate] })).toContainEqual(
        expect.objectContaining({ id: innate, innate: true }),
      )
    }
    for (const namedPokemonId of [undefined, 'Rapid Jim', OLIGARCH_RON_ID, 'fake-id']) {
      expect(getAvailableMoveOptions({ ...params, namedPokemonId })).not.toContainEqual(expect.objectContaining({ id: innate }))
      expect(validateAssignedMoveIds({ ...params, namedPokemonId, moveIds: [innate] }).success).toBe(false)
    }
    expect(validateAssignedMoveIds({ ...named, moveIds: [innate], maxAssignedMoves: 0 }).success).toBe(false)
  })
  test('existing owned capture identity supplies a normal battle slot and never grants other Pokémon the move', () => {
    const pokemon = makeBattlePokemon({ ...jimIdentity, speciesId: 69, formId: '69', level: 32 })
    const battleParams = { ...params, pokemon, assignedMoves: [], maxAssignedMoves: 1 }
    expect(getBattleMoveOptions(battleParams).map((move) => move.id)).toEqual([innate])
    expect(getBattleMoveOptions({ ...battleParams, maxAssignedMoves: 0 })).toEqual([])
    expect(getBattleMoveOptions({ ...battleParams, assignedMoves: [innate] }).map((move) => move.id)).toEqual([innate])
    expect(getBattleMoveOptions({ ...battleParams, pokemon: { ...pokemon, namedPokemonId: null }, assignedMoves: [innate] })).toEqual([])
    const owned = { ...battleParams, inventory: { 'tm-vine-whip': 1 }, assignedMoves: ['vine-whip'] }
    expect(getBattleMoveOptions(owned).map((move) => move.id)).toEqual(['vine-whip'])
    expect(getBattleMoveOptions({ ...owned, maxAssignedMoves: 2 }).map((move) => move.id)).toEqual(['vine-whip', innate])
  })
  test('wild Rapid Jim can select Extreme Speed even below the normal learn level', () => {
    const enemyMon = makeBattlePokemon({ ...jimIdentity, speciesId: 69, formId: '69', level: 32, aiMoves: [...getNamedPokemonInnateMoveIds(RAPID_JIM_ID)] })
    expect(selectEnemyAiMoveLoadout({ enemyMon, isWildBattle: true, maxMoves: 1 })).toEqual([innate])
  })
  for (const isPvp of [false, true]) {
    test('honours snapshots and the move budget in ' + (isPvp ? 'PvP' : 'PvE') + ' doubles', () => {
      const pokemon = makeBattlePokemon({ ...jimIdentity, speciesId: 69, formId: '69', level: 32, moveUsesRemaining: 1, currentHp: 1000, maxHp: 1000 })
      pokemon.battleMoveIds = getBattleMoveOptions({ ...params, pokemon, assignedMoves: [], maxAssignedMoves: 1 }).map((move) => move.id)
      const partner = makeBattlePokemon({ id: 'partner', types: ['normal'], currentHp: 1000, maxHp: 1000, moveUsesRemaining: 1 })
      const state = makePveBattleState({
        format: 'double', isPvp, activePlayerSlots: [0, 1], activeEnemySlots: [0, 1],
        playerTeam: [pokemon, partner],
        enemyTeam: [makeBattlePokemon({ id: 'enemy-a', types: ['normal'], currentHp: 1000, maxHp: 1000 }), makeBattlePokemon({ id: 'enemy-b', types: ['normal'], currentHp: 1000, maxHp: 1000 })],
      })
      const moves: DoublesAction[] = [
        { slot: 0, kind: 'move', moveId: innate, target: { side: 'opponent', slot: 0 } },
        { slot: 1, kind: 'basic', stance: 'tech', attackType: 'normal', target: { side: 'opponent', slot: 1 } },
      ]
      const enemy: DoublesAction[] = [
        { slot: 0, kind: 'basic', stance: 'tech', attackType: 'normal', target: { side: 'opponent', slot: 0 } },
        { slot: 1, kind: 'basic', stance: 'tech', attackType: 'normal', target: { side: 'opponent', slot: 1 } },
      ]
      expect(validateDoublesActions(state, 'player', moves)).toBeUndefined()
      const result = resolveDoublesTurn(state, moves, enemy, () => 0.1)
      expect(result.playerTeam[0].moveUsesRemaining).toBe(0)
      expect(result.enemyTeam[0].currentHp).toBeLessThan(1000)
      expect(validateDoublesActions(result, 'player', moves)).toContain('no move uses')
    })
  }
})

describe('Coco the Slowpoke', () => {
  const coco = namedPokemon.find(({ id }) => id === COCO_ID)!
  const well = { locationId: 'slowpoke-well-b1f-catch', speciesId: 79, formId: '79', rarity: 'normal', isAlpha: false } as const
  test('rolls exactly 1 in 256 after a normal Slowpoke spawns in the Well catch or battle', () => {
    for (const locationId of ['slowpoke-well-b1f-catch', 'slowpoke-well-b1f-battle', 'slowpoke-well-b2f-catch', 'slowpoke-well-b2f-battle']) {
      const candidates = getNamedPokemonCandidates({ ...well, locationId })
      expect(candidates).toEqual([coco])
      expect(rollNamedPokemon(candidates, () => true, () => 1 / 256)?.id).toBeUndefined()
      expect(rollNamedPokemon(candidates, () => true, () => 1 / 256 - Number.EPSILON)?.id).toBe(COCO_ID)
    }
    expect(getNamedPokemonCandidates({ ...well, speciesId: 41, formId: '41' })).toEqual([])
    expect(getNamedPokemonCandidates({ ...well, formId: '10164' })).toEqual([])
    expect(getNamedPokemonCandidates({ ...well, locationId: 'route-32-catch' })).toEqual([])
    expect(getNamedPokemonCandidates({ ...well, rarity: 'shiny' })).toEqual([])
    expect(getNamedPokemonCandidates({ ...well, isAlpha: true })).toEqual([])
  })
  test('Rash nature and fixed good IVs with zero EVs, regardless of RNG', () => {
    for (const random of [0.01, 0.99]) {
      const stats = generateNamedPokemonStats(coco, 12, 360, () => random)
      expect(stats.nature).toBe('rash')
      expect(stats.ivs).toEqual({ hp: 25, attack: 20, defense: 24, specialAttack: 31, specialDefense: 22, speed: 18 })
      expect(stats.evs).toEqual({ hp: 0, attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 })
    }
  })
  test('Coco can select Fire Blast without its TM and can use it as a wild opponent', () => {
    const params = { pokemonTypes: ['water', 'psychic'], pokemonFormId: '79', pokemonLevel: 32, inventory: {} }
    const pokemon = makeBattlePokemon({ speciesId: 79, formId: '79', level: 32, namedPokemonId: COCO_ID, name: 'Coco' })
    expect(getNamedPokemonInnateMoveIds(COCO_ID)).toEqual(['fire-blast'])
    expect(getAvailableMoveOptions({ ...params, namedPokemonId: COCO_ID, enforceLevel: true })).toContainEqual(
      expect.objectContaining({ id: 'fire-blast', innate: true }),
    )
    expect(getAvailableMoveOptions(params)).not.toContainEqual(expect.objectContaining({ id: 'fire-blast' }))
    expect(getBattleMoveOptions({ ...params, pokemon, assignedMoves: [], maxAssignedMoves: 1 }).map(({ id }) => id)).toEqual(['fire-blast'])
    const enemyMon = { ...pokemon, aiMoves: [...getNamedPokemonInnateMoveIds(COCO_ID)] }
    expect(selectEnemyAiMoveLoadout({ enemyMon, isWildBattle: true, maxMoves: 1 })).toEqual(['fire-blast'])
  })
})
