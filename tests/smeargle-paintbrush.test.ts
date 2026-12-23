import { describe, expect, test } from 'bun:test'
import { items } from '@/data/items'
import { getHeldItemOptions, canEquipHeldItemForSpecies, getHeldItemDefinition } from '@/utilities/pokemon/held-items'
import { processBattleAbilitySuppressionForState } from '@/utilities/battle/abilities'
import { getMove } from '@/data/moves'
import { getHeldAttackDamageMultiplier, applyHeldAttackBreak } from '@/utilities/battle/held-items'
import { initializeBattlePokemon } from '@/utilities/battle/stats-calc'
import { syncBattlePaintbrushType } from '@/utilities/battle/paintbrush'
import { calculateDamage } from '@/utilities/battle/damage-calc'
import { activateTeraOnPokemon, advanceTeraDuration, getEffectiveBattleTypes, resetBattleTypeChange } from '@/utilities/battle/tera'
import { applyMoveRuntimeEffects, resolveDamageRuleDamage } from '@/utilities/battle/move-effects'
import { applyBattleTransform, restoreOriginalTransform } from '@/utilities/battle/transform'
import { applyBattleRarityEntryEffects, processBattleRarityTurnEnd } from '@/utilities/battle/rarity-effects'
import { processDoublesPartnerItemTransfer } from '@/utilities/battle/doubles-abilities'
import { processDoublesEntry, resolveDoublesTurn, type DoublesAction } from '@/utilities/battle/doubles'
import { resolvePvpTurn } from '@/app/(frontend)/game/battles/pvp/resolution'
import { makeBattlePokemon, makePveBattleState, makePvpBattleState } from './helpers/battle-fixtures'

const smeargle = (type = 'fire') => makeBattlePokemon({
  speciesId: 235, formId: '235', name: 'Smeargle', types: ['normal'],
  heldItemId: `${type}-paintbrush`, pokemonResearchLevel: 1,
})

describe('Smeargle Paintbrushes', () => {
  test('18 permanent held items use distinct matching sprites and Smeargle-only effects', () => {
    const brushes = items.filter(item => item.id.endsWith('-paintbrush'))
    expect(brushes).toHaveLength(18)
    expect(new Set(brushes.map(item => item.heldConfig?.effect.pokemonType)).size).toBe(18)
    for (const item of brushes) {
      const type = item.id.replace('-paintbrush', '')
      expect(item.spriteId).toBe(`paintbrushes/${item.id}`)
      const active = smeargle(type)
      syncBattlePaintbrushType(active)
      expect(active.types).toEqual([type])
      expect(getHeldAttackDamageMultiplier(active, type)).toBe(1.2)
      expect(getHeldAttackDamageMultiplier(active, type === 'normal' ? 'fire' : 'normal')).toBe(0.9)
      expect(applyHeldAttackBreak(active, type, () => 0).applied).toBe(false)
      expect(active.heldItemId).toBe(item.id)
      const other = makeBattlePokemon({ heldItemId: item.id, types: ['grass'] })
      syncBattlePaintbrushType(other)
      expect(other.types).toEqual(['grass'])
      expect(getHeldAttackDamageMultiplier(other, type)).toBe(1)
      expect(getHeldAttackDamageMultiplier(other, 'water')).toBe(1)
    }
  })

  test('both held item pickers and the shared server equip predicate restrict brushes to Smeargle', () => {
    const brush = getHeldItemDefinition('normal-paintbrush')!
    const inventory = { 'normal-paintbrush': 1, 'shell-bell': 1 }
    expect(canEquipHeldItemForSpecies(brush, 235)).toBe(true)
    expect(canEquipHeldItemForSpecies(brush, 1)).toBe(false)
    expect(getHeldItemOptions(inventory, 235).map(item => item.id)).toContain('normal-paintbrush')
    expect(getHeldItemOptions(inventory, 1).map(item => item.id)).not.toContain('normal-paintbrush')
    expect(getHeldItemOptions(inventory, 1).map(item => item.id)).toContain('shell-bell')
  })

  test('Neutralizing Gas disables Klutz and restores brush typing until it leaves', () => {
    const user = smeargle('ghost')
    user.ability = 'klutz'
    const gas = makeBattlePokemon({ id: 'gas', ability: 'neutralizing_gas' })
    const state = makePveBattleState({ playerTeam: [user], enemyTeam: [gas] })
    processBattleAbilitySuppressionForState(state)
    expect(user.types).toEqual(['ghost'])
    expect(getHeldAttackDamageMultiplier(user, 'ghost')).toBe(1.2)
    gas.currentHp = 0
    processBattleAbilitySuppressionForState(state)
    expect(user.types).toEqual(['normal'])
    expect(getHeldAttackDamageMultiplier(user, 'ghost')).toBe(1)
  })

  test('both battle modes initialize from a copy without changing the underlying Smeargle', () => {
    const source = smeargle('ghost')
    const battle = initializeBattlePokemon(source, undefined, false, undefined, 1)
    expect(battle.types).toEqual(['ghost'])
    expect(source.types).toEqual(['normal'])
    expect(source.battlePaintbrushOriginalTypes).toBeUndefined()
    expect(getHeldAttackDamageMultiplier(battle, 'ghost')).toBe(1.2)
    const fighting = makeBattlePokemon({ types: ['fighting'] })
    const result = calculateDamage(fighting, battle, 'power', 1, 'fighting')
    expect(result.isImmune).toBe(true)
  })

  test('temporary move typing and Tera restore to the brush type, then Knock Off restores native type', () => {
    const target = smeargle('ghost')
    syncBattlePaintbrushType(target)
    const user = makeBattlePokemon({ name: 'Soaker' })
    const state = makePveBattleState({ playerTeam: [user], enemyTeam: [target] })
    applyMoveRuntimeEffects({ move: getMove('soak')!, state, side: 'player', attacker: user, defender: target })
    expect(target.types).toEqual(['water'])
    resetBattleTypeChange(target)
    expect(target.types).toEqual(['ghost'])
    target.teraType = 'fire'
    expect(activateTeraOnPokemon(target, 1)).toBe(true)
    expect(getEffectiveBattleTypes(target)).toEqual(['fire'])
    for (let turn = 2; turn < 5; turn++) advanceTeraDuration(target, turn)
    expect(getEffectiveBattleTypes(target)).toEqual(['ghost'])
    applyMoveRuntimeEffects({ move: getMove('knock-off')!, state, side: 'player', attacker: user, defender: target })
    expect(target.types).toEqual(['normal'])
    expect(getHeldAttackDamageMultiplier(target, 'ghost')).toBe(1)
  })

  test('Transform copies the target normally; restoring transform and switching resumes brush', () => {
    const user = smeargle('steel')
    syncBattlePaintbrushType(user)
    const target = makeBattlePokemon({ types: ['water', 'flying'], formId: '130' })
    applyBattleTransform(user, target)
    syncBattlePaintbrushType(user)
    expect(user.types).toEqual(['water', 'flying'])
    expect(getHeldAttackDamageMultiplier(user, 'steel')).toBe(1)
    restoreOriginalTransform(user)
    expect(user.types).toEqual(['steel'])
    expect(getHeldAttackDamageMultiplier(user, 'steel')).toBe(1.2)
  })

  test('brush typing respects Klutz/research gates and preserves natural rarity under the brush', () => {
    const user = smeargle('normal')
    syncBattlePaintbrushType(user)
    expect(user.types).toEqual(['normal'])
    expect(getHeldAttackDamageMultiplier(user, 'normal')).toBe(1.2)
    user.ability = 'klutz'
    syncBattlePaintbrushType(user)
    expect(getHeldAttackDamageMultiplier(user, 'normal')).toBe(1)
    user.ability = undefined
    user.pokemonResearchLevel = 0
    syncBattlePaintbrushType(user)
    expect(getHeldAttackDamageMultiplier(user, 'normal')).toBe(1)
    const rainbow = smeargle('dragon')
    rainbow.rarity = 'rainbow'
    syncBattlePaintbrushType(rainbow)
    applyBattleRarityEntryEffects(rainbow, () => 0)
    expect(rainbow.types).toEqual(['dragon'])
    processBattleRarityTurnEnd(rainbow, () => 0.5)
    expect(rainbow.types).toEqual(['dragon'])
    rainbow.heldItemId = null
    syncBattlePaintbrushType(rainbow)
    expect(rainbow.types).toHaveLength(2)
    expect(rainbow.types[0]).toBe('normal')
  })

  test('damage calculator combines ordinary STAB with the brush modifier and standard weaknesses', () => {
    const actor = smeargle('fire')
    syncBattlePaintbrushType(actor)
    const baseline = { ...actor, heldItemId: null, heldItem: undefined }
    const target = makeBattlePokemon({ types: ['normal'], currentHp: 1000, maxHp: 1000 })
    const originalRandom = Math.random
    Math.random = () => 0.99
    try {
      const damage = (mon: typeof actor, type: string) =>
        calculateDamage(mon, target, 'tech', 1, type, 150, undefined, 0, undefined, undefined, { moveId: type === 'fire' ? 'flamethrower' : 'surf' }).damage
      const baselineFire = damage(baseline, 'fire')
      const boostedFire = damage(actor, 'fire')
      const baselineWater = damage(baseline, 'water')
      const reducedWater = damage(actor, 'water')
      expect(Math.abs(boostedFire - 1.2 * baselineFire)).toBeLessThanOrEqual(1.2)
      expect(Math.abs(reducedWater - 0.9 * baselineWater)).toBeLessThanOrEqual(1)
      expect(boostedFire).toBeGreaterThan(baselineFire)
      expect(reducedWater).toBeLessThan(baselineWater)
      expect(resolveDamageRuleDamage({
        rule: getMove('sonic-boom')?.damageRule, attacker: actor, defender: target,
      }).damage).toBe(20)
      expect(resolveDamageRuleDamage({
        rule: getMove('seismic-toss')?.damageRule, attacker: actor, defender: target,
      }).damage).toBe(actor.level)
    } finally {
      Math.random = originalRandom
    }
  })

  test('normal attacks cannot hit a Ghost-brush Smeargle in PvP singles', async () => {
    const actor = smeargle('ghost')
    syncBattlePaintbrushType(actor)
    const opponent = makeBattlePokemon({ id: 'enemy', types: ['normal'] })
    const state = makePvpBattleState({ playerTeam: [actor], enemyTeam: [opponent] })
    const hp = actor.currentHp
    const result = await resolvePvpTurn(state,
      { stance: 'power', attackType: 'ghost' },
      { stance: 'power', attackType: 'normal' },
      { persist: false, random: () => 0.99 })
    expect(result.playerTeam[0].currentHp).toBe(hp)
  })

  test('doubles entry and Symbiosis item transfer synchronize both held state and typing', () => {
    const recipient = smeargle('ghost')
    recipient.heldItemId = null
    const partner = makeBattlePokemon({ id: 'partner', ability: 'symbiosis', heldItemId: 'fire-paintbrush' })
    const state = makePveBattleState({
      format: 'double', playerTeam: [partner, recipient],
      enemyTeam: [makeBattlePokemon({ id: 'e0' }), makeBattlePokemon({ id: 'e1' })],
      activePlayerSlots: [0, 1], activeEnemySlots: [0, 1],
    })
    processDoublesEntry(state, 'player', 1)
    expect(processDoublesPartnerItemTransfer(state, 'player', 1)).toContain('Symbiosis')
    expect(recipient.types).toEqual(['fire'])
    expect(recipient.heldItem?.id).toBe('fire-paintbrush')
    expect(getHeldAttackDamageMultiplier(partner, 'fire')).toBe(1)
  })

  for (const pvp of [false, true]) {
    test(`brush type and immunity apply on the second slot in ${pvp ? 'PvP' : 'PvE'} doubles`, async () => {
      const actor = smeargle('ghost')
      const other = makeBattlePokemon({ id: 'ally', types: ['normal'] })
      const opponents = [makeBattlePokemon({ id: 'enemy-1', types: ['normal'] }), makeBattlePokemon({ id: 'enemy-2', types: ['normal'] })]
      const state = (pvp ? makePvpBattleState : makePveBattleState)({
        format: 'double', playerTeam: [other, actor], enemyTeam: opponents,
        activePlayerSlots: [0, 1], activeEnemySlots: [0, 1],
      })
      processDoublesEntry(state, 'player', 1)
      expect(actor.types).toEqual(['ghost'])
      const basic = (slot: 0 | 1, attackType: string): DoublesAction =>
        ({ slot, kind: 'basic', stance: 'power', attackType, target: { side: 'opponent', slot } })
      const playerActions = [basic(0, 'normal'), basic(1, 'ghost')]
      const enemyActions = [basic(0, 'normal'), basic(1, 'normal')]
      const hp = actor.currentHp
      const next = pvp
        ? await resolvePvpTurn(state, { stance: 'tech', actions: playerActions }, { stance: 'tech', actions: enemyActions }, { persist: false, random: () => 0.99 })
        : resolveDoublesTurn(state, playerActions, enemyActions, () => 0.99)
      expect(next.playerTeam[1].currentHp).toBe(hp)
    })
  }
})
