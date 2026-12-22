import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { allPokemon } from '@/data/pokemon'
import { items } from '@/data/items'
import pokemonResearchLevelRewards from '@/data/pokemon-research-level-rewards.json'
import {
  ORIGINAL_SPEED_TM_BALANCE_AUDIT,
  ORIGINAL_SPEED_TM_MOVES,
} from '@/data/moves/tms/original-speed'
import { getEnemyAiMoveIds } from '@/utilities/battle/enemy-ai'
import type { BattlePokemon } from '@/utilities/battle/types'

describe('original Speed TM moves', () => {
  test('covers the planned move count and all 18 elemental types', () => {
    expect(ORIGINAL_SPEED_TM_MOVES).toHaveLength(120)
    expect(new Set(ORIGINAL_SPEED_TM_MOVES.map((move) => move.id)).size).toBe(
      120,
    )

    const typeCounts = new Map<string, number>()
    for (const move of ORIGINAL_SPEED_TM_MOVES) {
      const type = String(move.forcedType)
      typeCounts.set(type, (typeCounts.get(type) ?? 0) + 1)
    }
    expect(typeCounts.size).toBe(18)
    expect(
      [...typeCounts.values()].every((count) => count >= 6 && count <= 7),
    ).toBe(true)
    expect(
      ORIGINAL_SPEED_TM_MOVES.filter((move) => move.damage > 0),
    ).toHaveLength(104)
    expect(
      ORIGINAL_SPEED_TM_MOVES.filter((move) => move.damage === 0),
    ).toHaveLength(16)
    expect(
      ORIGINAL_SPEED_TM_MOVES.every((move) => move.stance === 'speed'),
    ).toBe(true)

    const effectSignatures = new Set(
      ORIGINAL_SPEED_TM_MOVES.map((move) =>
        JSON.stringify({
          damage: move.damage === 0 ? 'status' : 'attack',
          buffs: move.buffs?.map((buff) => buff.stat),
          debuffs: move.debuffs?.map((debuff) => debuff.stat),
          status: move.status?.id,
          multiHit: move.multiHit,
          contest: Boolean(move.contest),
          pivot: Boolean(move.switchEffect),
          recoil: Boolean(move.selfDamage),
          absorb: Boolean(move.absorb),
          interrupt: Boolean(move.interruptEnemyMove),
          crit: Boolean(move.critChance),
          conditional: move.conditionalDamageModifiers?.map(
            (effect) => effect.type,
          ),
          ignoresStages: Boolean(move.ignoreDefenderStatStages),
          targetAttack: Boolean(move.damageStatSource),
          statStageEffect: move.statStageEffect?.type,
          nextDamage: Boolean(move.nextDamageModifier),
          nextAccuracy: Boolean(move.nextAccuracyBypass),
          cure: Boolean(move.statusCure),
          alwaysHits: Boolean(move.alwaysHits),
        }),
      ),
    )
    expect(effectSignatures.size).toBeGreaterThanOrEqual(40)
    expect(
      ORIGINAL_SPEED_TM_MOVES.filter((move) =>
        move.buffs?.some((buff) => buff.stat === 'speed'),
      ),
    ).toHaveLength(7)
  })

  test('separates compatible users from each TM single Research unlock', () => {
    const allFormIds = new Set(
      allPokemon.flatMap((species) => species.forms.map((form) => form.id)),
    )
    const tmIds = new Set(
      items.filter((item) => item.category === 'tm').map((item) => item.id),
    )
    const rewards = pokemonResearchLevelRewards as Array<{
      formId: string
      level: number
      itemId: string
    }>
    const speciesByFormId = new Map(
      allPokemon.flatMap((species) =>
        species.forms.map((form) => [form.id, { species, form }] as const),
      ),
    )
    const originalMoveIds = new Set(ORIGINAL_SPEED_TM_MOVES.map((move) => `tm-${move.id}`))
    const originalRewards = rewards.filter((reward) => originalMoveIds.has(reward.itemId))

    expect(originalRewards).toHaveLength(120)
    expect(new Set(originalRewards.map((reward) => reward.formId)).size).toBeLessThan(
      originalRewards.length,
    )

    for (const move of ORIGINAL_SPEED_TM_MOVES) {
      const itemId = `tm-${move.id}`
      expect(tmIds.has(itemId)).toBe(true)
      expect(move.formId?.length).toBeGreaterThanOrEqual(20)

      for (const formId of move.formId ?? []) {
        expect(allFormIds.has(formId)).toBe(true)
      }

      const moveRewards = rewards.filter((reward) => reward.itemId === itemId)
      expect(moveRewards).toHaveLength(1)
      expect(move.formId).toContain(moveRewards[0]?.formId)
      expect(allFormIds.has(moveRewards[0]?.formId ?? '')).toBe(true)
      expect(moveRewards[0]?.level).toBe(move.level! / 10)

      const researcher = speciesByFormId.get(moveRewards[0]!.formId)
      expect(researcher?.form.types.some((type) => type.toLowerCase() === move.forcedType)).toBe(
        true,
      )
      expect(researcher?.species.is_legendary || researcher?.species.is_mythical).not.toBe(true)
      if (moveRewards[0]!.level <= 2) {
        const researcherBst = Object.values(researcher!.form.stats).reduce(
          (total, stat) => total + stat,
          0,
        )
        expect(researcherBst).toBeLessThanOrEqual(525)
      }
    }

    const compatibleFormIds = new Set(
      ORIGINAL_SPEED_TM_MOVES.flatMap((move) => move.formId ?? []),
    )
    const compatibleSpecies = new Set(
      allPokemon
        .filter((species) =>
          species.forms.some((form) => compatibleFormIds.has(form.id)),
        )
        .map((species) => species.id),
    )
    expect(compatibleFormIds.size).toBe(1360)
    expect(compatibleSpecies.size).toBe(998)
  })

  test('extends compatibility to same-type evolved forms', () => {
    const cinderSkateUsers = new Set(
      ORIGINAL_SPEED_TM_MOVES.find((move) => move.id === 'cinder-skate')?.formId,
    )

    expect(cinderSkateUsers.has('58')).toBe(true)
    expect(cinderSkateUsers.has('59')).toBe(true)
    expect(cinderSkateUsers.has('10229')).toBe(true)
    expect(cinderSkateUsers.has('10230')).toBe(true)
  })

  test('makes every move available to enemy AI for a compatible form at its level', () => {
    for (const move of ORIGINAL_SPEED_TM_MOVES) {
      const enemy = {
        formId: move.formId?.[0],
        level: move.level,
        name: 'Research move fixture',
      } as BattlePokemon

      expect(getEnemyAiMoveIds(enemy)).toContain(move.id)
    }
  })

  test('lists every new move in the user-facing catalog', () => {
    const catalog = readFileSync(
      new URL('../docs/game-data/original-speed-moves.md', import.meta.url),
      'utf8',
    )
    const formById = new Map(
      allPokemon.flatMap((species) =>
        species.forms.map((form) => [form.id, form] as const),
      ),
    )
    const rewards = pokemonResearchLevelRewards as Array<{
      formId: string
      level: number
      itemId: string
    }>

    for (const move of ORIGINAL_SPEED_TM_MOVES) {
      const row = catalog
        .split('\n')
        .find((line) => line.startsWith(`| ${move.name} [${move.id}] |`))
      expect(row).toBeDefined()

      const unlockColumn = row?.split('|')[5] ?? ''
      const usersColumn = row?.split('|')[6] ?? ''
      const moveRewards = rewards.filter((reward) => reward.itemId === `tm-${move.id}`)
      expect(moveRewards).toHaveLength(1)

      for (const reward of moveRewards) {
        const form = formById.get(reward.formId)
        expect(form).toBeDefined()
        const formLabel = `${form?.name} (${reward.formId})`
        expect(unlockColumn).toContain(`${formLabel}, BST `)
        expect(unlockColumn).toContain(`Research ${reward.level}`)
      }

      for (const formId of move.formId ?? []) {
        const form = formById.get(formId)
        expect(usersColumn).toContain(`${form?.name} (${formId})`)
      }
    }
  })

  test('documents an individual balance and unlock review for every new TM', () => {
    const audit = readFileSync(
      new URL('../docs/game-data/original-speed-move-balance-audit.md', import.meta.url),
      'utf8',
    )

    expect(ORIGINAL_SPEED_TM_BALANCE_AUDIT).toHaveLength(120)
    for (const move of ORIGINAL_SPEED_TM_MOVES) {
      expect(audit).toContain(`| ${move.id} |`)
    }
  })
})
