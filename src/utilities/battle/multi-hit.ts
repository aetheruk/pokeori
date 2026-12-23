import {
  applyPokemonResearchEndure,
  canApplyPokemonResearchEndure,
} from './research-survival'
import { applyHeldBerryAfterDamage, applyHeldDamageBlock, applyHeldItemDurabilityOnHit, getHeldAttackImmunityMessage } from './held-items'
import {
  applyBattleAbilityDamageModifiers,
  applyBattleAbilityOnDamagedStatStages,
} from './abilities'
import { applyBattleFormChange } from './stats-calc'
import { getSecondaryStatusAttackReflection } from './secondary-statuses'
import { recordBattleDamage } from './move-effects'
import type { BattlePokemon, BattleStance, BattleState } from './types'

type BattleSide = 'player' | 'enemy'

export interface AppliedRepeatedHitDamage {
  damage: number
  messages: string[]
  previousHp: number
  firstHitDamage: number
  attemptedHits: number
  reflected?: boolean
  reflectedDamage?: number
  blockedByHeldItem?: boolean
}

export function tryReflectAttackDamage(params: {
  state?: BattleState
  attacker?: BattlePokemon
  attackerSide?: BattleSide
  defender: BattlePokemon
  defenderSide?: BattleSide
  baseDamage: number
  attackType?: string
}): AppliedRepeatedHitDamage | undefined {
  // The returned damage is not a new attack, so it cannot bounce again.
  const { attacker, defender, attackType, defenderSide, state } = params
  if (!attacker || attacker === defender || defender.currentHp <= 0 || params.baseDamage < 1) return
  const reflection = getSecondaryStatusAttackReflection(defender, attackType, state, defenderSide)
  if (!reflection) return

  const damageReturned = Math.min(Math.max(0, attacker.currentHp), Math.floor(params.baseDamage))
  attacker.currentHp -= damageReturned
  reflection.reflectedAttack = true
  const sourceSide = params.attackerSide ??
    (defenderSide ? (defenderSide === 'player' ? 'enemy' : 'player') : undefined)
  if (defenderSide && sourceSide) {
    recordBattleDamage({
      state,
      sourceSide: defenderSide,
      targetSide: sourceSide,
      sourcePokemon: defender,
      targetPokemon: attacker,
      move: { id: reflection.id, name: reflection.name },
      damage: damageReturned,
      attackType,
    })
  }
  const ownerName = state && sourceSide
    ? (sourceSide === 'player' ? state.playerName : state.enemyName)
    : undefined
  return {
    damage: 0,
    messages: [
      `${defender.name}'s ${reflection.name} reflected the attack!`,
      ...(damageReturned > 0
        ? [`${ownerName ? `${ownerName}'s ` : ''}${attacker.name} took the reflected hit. [icon:damage:${damageReturned}]`]
        : []),
    ],
    previousHp: defender.currentHp,
    firstHitDamage: 0,
    attemptedHits: 0,
    reflected: true,
    reflectedDamage: damageReturned,
  }
}

function splitDamageIntoHitChunks(
  totalDamage: number,
  hitCount: number,
): number[] {
  const count = Math.max(1, Math.floor(hitCount))
  const damage = Math.max(0, Math.floor(totalDamage))
  if (count === 1 || damage <= 0) return [damage]

  const chunks: number[] = []
  let remainingDamage = damage
  for (let index = 0; index < count; index += 1) {
    const hitsLeft = count - index
    const chunk = Math.ceil(remainingDamage / hitsLeft)
    chunks.push(chunk)
    remainingDamage = Math.max(0, remainingDamage - chunk)
  }
  return chunks
}

export function applyRepeatedHitDamage(params: {
  state?: BattleState
  attacker?: BattlePokemon
  attackerSide?: BattleSide
  defender: BattlePokemon
  defenderSide?: BattleSide
  baseDamage: number
  hitCount?: number
  attackStance?: BattleStance
  attackType?: string
  typeEffectiveness?: number
  typeImmunityBypassAttackTypes?: string[] | true
  criticalHit?: boolean
  random?: () => number
  hitCountMessage?: boolean
}): AppliedRepeatedHitDamage {
  const immunityMessage = getHeldAttackImmunityMessage(params.defender, params.attackType, params.baseDamage)
  if (immunityMessage) {
    return {
      damage: 0,
      messages: [immunityMessage],
      previousHp: params.defender.currentHp,
      firstHitDamage: 0,
      attemptedHits: 0,
      blockedByHeldItem: true,
    }
  }
  const reflection = tryReflectAttackDamage(params)
  if (reflection) return reflection

  const hitCount = Math.max(1, Math.floor(params.hitCount ?? 1))
  const chunks = splitDamageIntoHitChunks(params.baseDamage, hitCount)
  const messages: string[] = []
  const previousHp = params.defender.currentHp
  let totalDamage = 0
  let firstHitDamage = 0
  let attemptedHits = 0

  for (const chunk of chunks) {
    if (params.defender.currentHp <= 0) break
    attemptedHits += 1
    if (chunk <= 0) continue

    const abilityResult = applyBattleAbilityDamageModifiers({
      attacker: params.attacker,
      defender: params.defender,
      damage: chunk,
      attackStance: params.attackStance,
      attackType: params.attackType,
      typeEffectiveness: params.typeEffectiveness,
      typeImmunityBypassAttackTypes: params.typeImmunityBypassAttackTypes,
    })
    messages.push(...abilityResult.messages)
    applyBattleFormChange(params.defender, abilityResult.formChangeId)

    const blockResult = applyHeldDamageBlock(
      params.defender,
      abilityResult.damage,
      params.random,
      { attackType: params.attackType, typeEffectiveness: params.typeEffectiveness },
    )
    if (blockResult.message) messages.push(blockResult.message)

    const endureResult = applyPokemonResearchEndure(
      params.defender,
      blockResult.damage,
      params.random,
      canApplyPokemonResearchEndure(params.state, params.defenderSide),
    )
    const hitPreviousHp = params.defender.currentHp
    params.defender.currentHp = Math.max(
      0,
      params.defender.currentHp - endureResult.damage,
    )
    totalDamage += endureResult.damage
    if (firstHitDamage === 0) firstHitDamage = endureResult.damage
    if (endureResult.message) messages.push(endureResult.message)
    const durability = applyHeldItemDurabilityOnHit({
      state: params.state,
      pokemon: params.defender,
      defenderSide: params.defenderSide,
      damage: endureResult.damage,
    })
    totalDamage += durability.disqualificationDamage
    if (durability.message) messages.push(durability.message)

    const attackerHpBeforeBerry = params.attacker?.currentHp ?? 0
    messages.push(...applyHeldBerryAfterDamage({
      attacker: params.attacker, defender: params.defender, damage: endureResult.damage,
      attackStance: params.attackStance, typeEffectiveness: params.typeEffectiveness,
      berryConsumed: blockResult.berryConsumed,
    }))
    if (params.attacker) {
      messages.push(
        ...applyBattleAbilityOnDamagedStatStages({
          defender: params.defender,
          attacker: params.attacker,
          damage: endureResult.damage,
          previousHp: hitPreviousHp,
          attackStance: params.attackStance,
          attackType: params.attackType,
          criticalHit: params.criticalHit,
          weather: params.state?.weather?.weather,
          state: params.state,
          defenderSide: params.defenderSide,
          random: params.random,
        }),
      )
    }
    if (attackerHpBeforeBerry > 0 && params.attacker && params.attacker.currentHp <= 0) break
  }

  if (params.hitCountMessage !== false && hitCount > 1 && attemptedHits > 1) {
    const source = params.attacker?.name || 'The attack'
    messages.push(`${source} hit ${attemptedHits} times!`)
  }

  return {
    damage: totalDamage,
    messages,
    previousHp,
    firstHitDamage,
    attemptedHits,
  }
}
