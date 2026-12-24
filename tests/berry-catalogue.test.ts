import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { items, getItemById } from '@/data/items'
import { CLASSIC_BERRY_IDS, HYPER_BERRY_IDS } from '@/data/items/berry-flavours'
import { EXISTING_RANDOM_HELD_BERRY_IDS } from '@/data/items/entries/berries'
import { getMove } from '@/data/moves'
import { isPokemonTargetedInventoryItem } from '@/utilities/pokemon/item-target-check'
import { applyHeldDamageBlock, applyHeldBerryAfterDamage, applyHeldItemIfTriggered, applyHeldEndTurnItem } from '@/utilities/battle/held-items'
import { getEffectiveMoveAccuracy } from '@/utilities/battle/move-effects'
import { applyRepeatedHitDamage } from '@/utilities/battle/multi-hit'
import { applyPveDamageExchange } from '@/utilities/battle/engine/pve-turn'
import { resolvePvpCombat } from '@/utilities/battle/engine/pvp-turn'
import { resolveDoublesTurn, type DoublesAction } from '@/utilities/battle/doubles'
import { makeBattlePokemon, makePveBattleState, makePvpBattleState } from './helpers/battle-fixtures'

const berry = (slug: string) => getItemById(`${slug}-berry`)!
const holder = (slug: string, extras = {}) => makeBattlePokemon({
  heldItemId: berry(slug).id,
  heldItem: { id: berry(slug).id, name: berry(slug).name },
  ...extras,
})

describe('Audited berry catalogue', () => {
  test('all 68 standard berries and 33 Z-A Hyperspace variants are distinct and have sprites and data', () => {
    const berries = items.filter(i => i.category === 'berry')
    expect(berries).toHaveLength(101)
    expect(new Set(berries.map(i => i.id)).size).toBe(101)
    expect(CLASSIC_BERRY_IDS).toHaveLength(67)
    expect(HYPER_BERRY_IDS).toHaveLength(33)
    for (const slug of [...CLASSIC_BERRY_IDS, 'hopo', ...HYPER_BERRY_IDS]) {
      const item = berry(slug)
      expect(item).toBeDefined()
      expect(existsSync(`public/sprites/items/${item.spriteId}.avif`), item.id).toBe(true)
      if (slug === 'hopo' || slug.startsWith('hyper-')) {
        expect(item.berryFlavor).toBeNull()
      } else {
        expect(Object.keys(item.berryFlavor!).sort()).toEqual(['bitter', 'dry', 'sour', 'spicy', 'sweet'])
        expect(Object.values(item.berryFlavor!).every(v => Number.isInteger(v) && v >= 0)).toBe(true)
      }
      if (slug.startsWith('hyper-')) {
        expect(item.berryIngredientOnly).toBe(true)
        expect(item.heldConfig).toBeUndefined()
        expect(Object.keys(item.berryZaFlavor!).sort()).toEqual(['bitter', 'fresh', 'sour', 'spicy', 'sweet'])
      }
    }
    expect(berry('oran').berryFlavor).toEqual({ spicy: 10, dry: 10, sweet: 0, bitter: 10, sour: 10 })
    expect(berry('hyper-coba').berryZaFlavor).toEqual({ spicy: 95, fresh: 5, sweet: 10, bitter: 10, sour: 0 })
    expect(EXISTING_RANDOM_HELD_BERRY_IDS).toEqual([
      'oran-berry', 'sitrus-berry', 'wiki-berry', 'cheri-berry', 'chesto-berry',
      'pecha-berry', 'rawst-berry', 'aspear-berry', 'persim-berry', 'lum-berry',
    ])
  })

  test('six EV-reducing berries have their training effects without losing crafting or flavour metadata', () => {
    for (const [slug, stat] of [['pomeg', 'hp'], ['kelpsy', 'attack'], ['qualot', 'defense'], ['hondew', 'specialAttack'], ['grepa', 'specialDefense'], ['tamato', 'speed']] as const) {
      const item = berry(slug)
      expect(item.effects).toEqual({ decreaseEv: { stat, amount: 10 } })
      expect(item.category).toBe('berry')
      expect(item.berryPower).toBe(10)
      expect(item.heldConfig).toBeUndefined()
      expect(item.berryFlavor).not.toBeNull()
      expect(isPokemonTargetedInventoryItem(item)).toBe(true)
    }
    expect(isPokemonTargetedInventoryItem(berry('oran'))).toBe(false)
    expect(isPokemonTargetedInventoryItem(berry('hyper-pomeg'))).toBe(false)
  })
})

describe('New berry runtime', () => {
  test('all 18 resist berries soften only their own effective type, or any Normal hit for Chilan', () => {
    const pairs = [
      ['occa','fire'], ['passho','water'], ['wacan','electric'], ['rindo','grass'],
      ['yache','ice'], ['chople','fighting'], ['kebia','poison'], ['shuca','ground'],
      ['coba','flying'], ['payapa','psychic'], ['tanga','bug'], ['charti','rock'],
      ['kasib','ghost'], ['haban','dragon'], ['colbur','dark'], ['babiri','steel'],
      ['chilan','normal'], ['roseli','fairy'],
    ]
    for (const [slug, type] of pairs) {
      const mon = holder(slug)
      expect(applyHeldDamageBlock(mon, 60, () => 0, { attackType: 'not-type', typeEffectiveness: 2 }).damage).toBe(60)
      if (slug !== 'chilan') {
        expect(applyHeldDamageBlock(mon, 60, () => 0, { attackType: type, typeEffectiveness: 1 }).damage).toBe(60)
      }
      expect(applyHeldDamageBlock(mon, 60, () => 0, { attackType: type, typeEffectiveness: slug === 'chilan' ? 1 : 2 }).damage).toBe(30)
      expect(mon.heldItem).toBeUndefined()
      expect(mon.consumedHeldItems?.length).toBe(1)
      expect(applyHeldDamageBlock(mon, 60, () => 0, { attackType: type, typeEffectiveness: 2 }).damage).toBe(60)
    }
    const ripen = holder('occa', { ability: 'ripen' })
    expect(applyHeldDamageBlock(ripen, 60, () => 0, { attackType: 'fire', typeEffectiveness: 2 }).damage).toBe(15)
    const klutz = holder('occa', { ability: 'klutz' })
    expect(applyHeldDamageBlock(klutz, 60, () => 0, { attackType: 'fire', typeEffectiveness: 2 }).damage).toBe(60)
    expect(klutz.heldItem?.id).toBe('occa-berry')
  })

  test('half damage applies to one hit, including in PVE exchange, with Cheek Pouch after damage', () => {
    const mon = holder('occa', { ability: 'cheek_pouch' })
    const attacker = makeBattlePokemon({ id: 'attacker', types: ['fire'] })
    const result = applyRepeatedHitDamage({ attacker, defender: mon, baseDamage: 60, hitCount: 2, attackType: 'fire', typeEffectiveness: 2, random: () => 0 })
    expect(result.damage).toBe(45)
    expect(mon.currentHp).toBe(90) // 120 - 15 + 15 (capped) - 30
    const pveMon = holder('occa')
    const pve = applyPveDamageExchange({ playerMon: attacker, enemyMon: pveMon, playerDamage: 60, enemyDamage: 0, playerAttackType: 'fire', playerTypeEffectiveness: 2 })
    expect(pve.playerDamage).toBe(30)
    expect(pveMon.currentHp).toBe(90)
  })

  test('quarter-HP healing uses each nature taste; matching or neutral nature does not confuse', () => {
    for (const [slug, nature] of [['figy','modest'], ['wiki','adamant'], ['mago','brave'], ['aguav','naughty'], ['iapapa','lonely']]) {
      const mon = holder(slug, { currentHp: 30, nature })
      expect(applyHeldItemIfTriggered(mon, 'hp', () => 0).applied).toBe(true)
      expect(mon.currentHp).toBe(70)
      expect(mon.status?.id).toBe('confusion')
      const neutral = holder(slug, { currentHp: 30, nature: 'hardy' })
      applyHeldItemIfTriggered(neutral, 'hp', () => 0)
      expect(neutral.status).toBeUndefined()
    }
  })

  test('pinch stats, critical stages, randomly selected non-maxed stat, and Gluttony work', () => {
    for (const [slug, stat] of [['liechi','attack'], ['ganlon','defense'], ['salac','speed'], ['petaya','specialAttack'], ['apicot','specialDefense'], ['lansat','crit']] as const) {
      const mon = holder(slug, { currentHp: 31 })
      expect(applyHeldItemIfTriggered(mon, 'hp').applied).toBe(false)
      mon.currentHp = 30
      expect(applyHeldItemIfTriggered(mon, 'hp').applied).toBe(true)
      expect(mon.statStages?.[stat]).toBe(slug === 'lansat' ? 2 : 1)
    }
    const starf = holder('starf', { currentHp: 30, statStages: { attack: 6, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0, crit: 0, accuracy: 0, evasion: 0 } })
    expect(applyHeldItemIfTriggered(starf, 'hp', () => 0).applied).toBe(true)
    expect(starf.statStages!.defense).toBe(2)
    expect(applyHeldItemIfTriggered(holder('liechi', { currentHp: 60, ability: 'gluttony' }), 'hp').applied).toBe(true)
  })

  test('reactive berries require correct stance or super-effective damage and a surviving owner', () => {
    const attacker = makeBattlePokemon({ id: 'attacker' })
    const kee = holder('kee', { currentHp: 100 })
    expect(applyHeldBerryAfterDamage({ defender: kee, attacker, damage: 20, attackStance: 'tech' })).toEqual([])
    expect(applyHeldBerryAfterDamage({ defender: kee, attacker, damage: 20, attackStance: 'power' })).not.toEqual([])
    expect(kee.statStages?.defense).toBe(1)
    const maranga = holder('maranga', { currentHp: 100 })
    applyHeldBerryAfterDamage({ defender: maranga, attacker, damage: 20, attackStance: 'tech' })
    expect(maranga.statStages?.specialDefense).toBe(1)
    for (const [slug, stance] of [['jaboca','power'], ['rowap','tech']] as const) {
      const mon = holder(slug, { currentHp: 100 })
      const before = attacker.currentHp
      applyHeldBerryAfterDamage({ defender: mon, attacker, damage: 20, attackStance: stance })
      expect(attacker.currentHp).toBe(before - 15)
      expect(mon.heldItem).toBeUndefined()
    }
    const enigma = holder('enigma', { currentHp: 70 })
    expect(applyHeldBerryAfterDamage({ defender: enigma, attacker, damage: 20, typeEffectiveness: 1 })).toEqual([])
    applyHeldBerryAfterDamage({ defender: enigma, attacker, damage: 20, typeEffectiveness: 2 })
    expect(enigma.currentHp).toBe(100)
    const fainted = holder('kee', { currentHp: 0 })
    expect(applyHeldBerryAfterDamage({ defender: fainted, attacker, damage: 20, attackStance: 'power' })).toEqual([])
    expect(fainted.heldItem?.id).toBe('kee-berry')
  })

  test('Micle is a one-move accuracy bonus, and Leppa recovers a move use after depletion', () => {
    const micle = holder('micle', { currentHp: 30 })
    applyHeldItemIfTriggered(micle, 'hp')
    const move = { ...getMove('tackle')!, accuracy: 50, alwaysHits: false }
    const accuracy = { attacker: micle, attackerSide: 'player' as const, move }
    expect(getEffectiveMoveAccuracy(accuracy)).toBe(60)
    expect(getEffectiveMoveAccuracy({ ...accuracy, consumeBerryAccuracy: true })).toBe(60)
    expect(getEffectiveMoveAccuracy(accuracy)).toBe(50)
    const leppa = holder('leppa', { moveUsesRemaining: 1 })
    expect(applyHeldItemIfTriggered(leppa, 'hp').applied).toBe(false)
    leppa.moveUsesRemaining = 0
    const state = makePveBattleState({ playerTeam: [leppa] })
    expect(applyHeldEndTurnItem(state, 'player').applied).toBe(true)
    expect(leppa.moveUsesRemaining).toBe(1)
    expect(state.powers!.moveUsesRemaining).toBe(1)
    expect(leppa.heldItem).toBeUndefined()
  })

  test('PvP combat and PvE/PvP doubles use the same resistance berry damage path', () => {
    const attacker = makeBattlePokemon({ id: 'attacker', types: ['fire'], name: 'Fire' })
    const defender = holder('occa', { id: 'defender', name: 'Leaf' })
    const bare = { ...defender, heldItem: undefined, heldItemId: null }
    const args = { attacker, attackerSide: 'player' as const, attackerName: 'Trainer', move: { stance: 'tech' as const, attackType: 'fire' }, playerMove: { stance: 'tech' as const }, enemyMove: { stance: 'tech' as const }, random: () => 0.9 }
    const plain = resolvePvpCombat({ ...args, defender: bare, state: makePvpBattleState({ playerTeam: [attacker], enemyTeam: [bare] }) })
    const protectedHit = resolvePvpCombat({ ...args, defender, state: makePvpBattleState({ playerTeam: [attacker], enemyTeam: [defender] }) })
    // Damage-calc rolls its own critical chance; the central helper explicitly
    // verifies exact damage. This entry-point test verifies real consumption.
    expect(plain.dmg).toBeGreaterThan(0)
    expect(protectedHit.dmg).toBeGreaterThan(0)
    expect(defender.heldItem).toBeUndefined()
    for (const pvp of [false, true]) {
      const target = holder('occa', { user: 'enemy', id: 'leaf', types: ['grass'], maxHp: 999, currentHp: 999 })
      const battle = makePveBattleState({
        format: 'double', isPvp: pvp, activePlayerSlots: [0,1], activeEnemySlots: [0,1],
        playerTeam: [makeBattlePokemon({ id: 'p1', types: ['fire'], maxHp: 999, currentHp: 999 }), makeBattlePokemon({ id: 'p2', types: ['normal'], maxHp: 999, currentHp: 999 })],
        enemyTeam: [target, makeBattlePokemon({ id: 'e2', user: 'enemy', types: ['normal'], maxHp: 999, currentHp: 999 })],
      })
      const basic = (slot: 0|1, type: string): DoublesAction => ({ slot, kind: 'basic', stance: 'tech', attackType: type, target: { side: 'opponent', slot } })
      resolveDoublesTurn(battle, [basic(0,'fire'),basic(1,'normal')], [basic(0,'grass'),basic(1,'normal')], () => 0.9)
      expect(battle.enemyTeam[0].heldItem).toBeUndefined()
      expect(battle.enemyTeam[0].consumedHeldItems?.[0]?.itemId).toBe('occa-berry')
    }
  })
})
