import { describe, expect, test } from 'bun:test'
import { toPerspectivePvpState } from '@/app/(frontend)/game/battles/pvp/state-utils'
import { items } from '@/data/items'
import { createInitialPowersState } from '@/data/powers'
import { validateCommonPowerRequirements } from '@/utilities/battle/action-validation'
import { applyBattleItemEffect } from '@/utilities/battle/item-effects'
import { initializeBattlePokemon } from '@/utilities/battle/stats-calc'
import { getDenseRarityCrystalId } from '@/utilities/pokemon/dense-rarity-crystals'
import { getPokemonItemUnavailableReason } from '@/utilities/pokemon/item-usability'
import {
  getBattleRestrictedPokemonRarityLabel,
  getRestrictedPokemonRarityLabel,
  POKEMON_RARITY_EFFECTS,
} from '@/utilities/pokemon/rarity-effects'
import { makeBattlePokemon, makePvpBattleState } from './helpers/battle-fixtures'

describe('Dense Crystal rarity eligibility', () => {
  test('only the matching positive inventory count unlocks a special rarity without spending it', () => {
    const candy = items.find((item) => item.id === 'rare-candy-m')!

    for (const { id: rarity, label } of POKEMON_RARITY_EFFECTS) {
      const pokemon = { rarity, level: 30, isAlpha: true }
      const crystalId = getDenseRarityCrystalId(rarity)
      const matched = Object.freeze({ [crystalId]: 1 })
      const unmatched = {
        [getDenseRarityCrystalId(rarity === 'gold' ? 'silver' : 'gold')]: 2,
        [crystalId]: 0,
        'shadow-crystal': 1,
      }
      const expected = rarity === 'normal' || rarity === 'shiny' ? null : label

      expect(getRestrictedPokemonRarityLabel(pokemon, unmatched)).toBe(expected)
      expect(getRestrictedPokemonRarityLabel(pokemon, matched)).toBeNull()
      expect(getPokemonItemUnavailableReason(candy, pokemon, undefined, unmatched))
        .toBe(expected ? `Items cannot be used on ${expected} Pokemon.` : null)
      expect(getPokemonItemUnavailableReason(candy, pokemon, undefined, matched)).toBeNull()
      expect(matched[crystalId]).toBe(1)
    }
  })

  test('legacy flags work and a client-supplied battle snapshot cannot unlock an owned action', () => {
    const shadowCrystal = getDenseRarityCrystalId('shadow')
    const radiantCrystal = getDenseRarityCrystalId('radiant')
    const shadow = { isShadow: true, ownedDenseRarityCrystalId: shadowCrystal }

    expect(getRestrictedPokemonRarityLabel(shadow)).toBe('Shadow')
    expect(getRestrictedPokemonRarityLabel(shadow, { [shadowCrystal]: 1 })).toBeNull()
    expect(getRestrictedPokemonRarityLabel({ isRadiant: true }, { [radiantCrystal]: 1 }))
      .toBeNull()
    expect(getRestrictedPokemonRarityLabel({ rarity: 'gold', shiny: true }, { [shadowCrystal]: 1 }))
      .toBe('Gold')
  })

  test('battle entry applies the owner-only snapshot, not one carried in the source Pokémon', () => {
    const crystalId = getDenseRarityCrystalId('gold')
    const source = makeBattlePokemon({
      rarity: 'gold',
      ownedDenseRarityCrystalId: crystalId,
      selectedPokemonPower: 'tera',
      teraType: 'fire',
    })
    const owned = initializeBattlePokemon(source, undefined, false, 100, 3, undefined, {
      ownerInventory: { [crystalId]: 1 },
    })
    const oppositePlayer = initializeBattlePokemon(
      { ...source, user: 'player-2' }, undefined, false, 100, 3, undefined,
      { ownerInventory: { [getDenseRarityCrystalId('silver')]: 1 } },
    )
    const npc = initializeBattlePokemon(source)

    const shared = makePvpBattleState({
      playerTeam: [owned],
      enemyTeam: [oppositePlayer],
    })
    const flipped = toPerspectivePvpState(structuredClone(shared), 'player-2', 'pvp-test')
    expect(getBattleRestrictedPokemonRarityLabel(flipped.playerTeam[0])).toBe('Gold')
    expect(getBattleRestrictedPokemonRarityLabel(flipped.enemyTeam[0])).toBeNull()
    expect(getBattleRestrictedPokemonRarityLabel(npc)).toBe('Gold')

    const powerInventory = { 'tera-orb': 1 }
    const powers = createInitialPowersState()
    powers.stanceWinCharges = 3
    for (const target of [owned, oppositePlayer, npc]) {
      const expected = target === owned
      expect(validateCommonPowerRequirements({
        command: { kind: 'tera' },
        inventory: powerInventory,
        pokemon: target,
        powers,
        trainerLevel: 100,
      })).toBe(expected ? null : 'Gold Pokemon cannot use Powers!')

      target.currentHp = 0
      expect(applyBattleItemEffect({ pokemon: target, battleEffect: { type: 'revive' } }).applied)
        .toBe(expected)
    }
  })
})
