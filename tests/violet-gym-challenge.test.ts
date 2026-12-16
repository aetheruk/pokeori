import { expect, test } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import { mapCriteriaToDisplayItem } from '@/components/game/shared/criteria-mapping'
import { getGridOverworldSpriteAppearance } from '@/data/games/overworld-sprites'
import { gridObjectPlacementSchema } from '@/data/games/grid-tiles'
import { battles } from '@/data/battles'
import { allGames } from '@/data/games'
import { violetGymGridAdventure } from '@/data/games/rock-push/entries/violet-gym'
import { items } from '@/data/items'
import {
  A_CHAT_WITH_FALKNER_TASK_ID,
  RETURNING_TO_VIOLET_GYM_TASK_ID,
  VIOLET_GYM_ABE_BATTLE_ID,
  VIOLET_GYM_CHALLENGE_ID,
  VIOLET_GYM_FALKNER_BATTLE_ID,
  VIOLET_GYM_FALKNER_ICON,
  VIOLET_GYM_ROD_BATTLE_ID,
  violetGymTeam,
} from '@/data/johto-violet-gym'
import { journalEntries } from '@/data/journal/journey-journal'
import { LIS_LAST_STAND_TASK_ID, SPROUT_TOWER_LI_ICON } from '@/data/johto-sprout-tower'
import { subCategories } from '@/data/sub-region-map'
import { tasks } from '@/data/tasks'
import { taskConditionSchema } from '@/data/tasks/condition-schema'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { getOrderedBattleWaveProgress, getRockPushObjectProofTargets, verifyRockPushProof } from '@/utilities/research/rock-push-verification'
import { applyPveEnemyDamage } from '@/utilities/battle/engine/pve-turn'
import { applyBattleItemEffect } from '@/utilities/battle/item-effects'
import { makeBattlePokemon, makePveBattleState } from './helpers/battle-fixtures'

test('the unlocked activity uses Li’s map portrait and Falkner’s return scene', () => {
  const conversation = tasks.find((task) => task.id === RETURNING_TO_VIOLET_GYM_TASK_ID)!
  expect(subCategories['Sprout Tower'].icon).toEqual(SPROUT_TOWER_LI_ICON)
  expect(conversation.requirements).toEqual([{ type: 'task_completed', targetId: LIS_LAST_STAND_TASK_ID }])
  expect(conversation.enterModal?.[3].buttons[0].text).toBe('5')
  const game = allGames.find((entry) => entry.id === VIOLET_GYM_CHALLENGE_ID)!
  expect(game.gameType).toBe('grid-puzzle')
  expect(game.criteria).toEqual([violetGymTeam])
  expect(game.rewards.map(({ type, targetId, quantity, secret }) => [type, targetId, quantity, secret])).toEqual([
    ['currency', 'pokedollars', 13800, true],
    ['item', 'tm-mirror-wing', 1, true],
    ['item', 'badge-johto-zephyr', 1, true],
  ])
  expect(game.rewards.filter((reward) => reward.type === 'item').every(({ targetId }) => items.some(({ id }) => id === targetId))).toBe(true)
  const canStart = (briefed: boolean, wins: number) => game.requirements.every((condition) => checkRequirement({
    completedTasks: briefed ? [{ taskId: conversation.id, count: 1 }] : [],
    gameResults: [{ gameId: game.id, wins, losses: 1 }],
  } as RequirementData, condition))
  expect(canStart(false, 0)).toBe(false)
  expect(canStart(true, 0)).toBe(true)
  expect(canStart(true, 1)).toBe(false)
})

test('Falkner’s one-time chat follows a full Gym win and awards Trainer XP', () => {
  const task = tasks.find(({ id }) => id === A_CHAT_WITH_FALKNER_TASK_ID)!
  expect(task).toMatchObject({
    category: 'Johto', subCategory: 'Violet City', icon: VIOLET_GYM_FALKNER_ICON,
    repeatable: false, chat: true,
    rewards: [{ type: 'xp', skill: 'battling', quantity: 2_000, dropChance: 100 }],
  })
  const available = (wins: number) => task.requirements.every((condition) => checkRequirement({
    gameResults: [{ gameId: VIOLET_GYM_CHALLENGE_ID, wins, losses: 1 }],
    battleResults: [{ battleId: VIOLET_GYM_FALKNER_BATTLE_ID, wins: 1, losses: 0 }],
  } as RequirementData, condition))
  expect(available(0)).toBe(false)
  expect(available(1)).toBe(true)
  const steps = task.enterModal!
  expect(steps.map(({ buttons }) => buttons[0])).toEqual([
    { text: 'Thanks', type: 'navigate', id: 2 },
    { text: 'Electricity?', type: 'navigate', id: 3 },
    { text: 'Whoa!', type: 'navigate', id: 4 },
    { text: 'Thanks', type: 'navigate', id: 5 },
    { text: 'A PokéGear?', type: 'navigate', id: 6 },
    { text: 'Thanks for the tip!', type: 'success' },
  ])
  expect(steps[1].message).toContain('Mirror Wing')
  expect(steps[3].message).toContain('Azalea Town')
  expect(steps[5].message).toContain('Goldenrod City')
  expect(task.exitModal?.message).toContain('professors')
  const journalIndex = journalEntries.findIndex(({ taskId }) => taskId === task.id)
  expect(journalEntries[journalIndex - 1]?.taskId).toBe(RETURNING_TO_VIOLET_GYM_TASK_ID)
})

test('requires at least three and checks every team member, including reserves', () => {
  expect(taskConditionSchema.safeParse(violetGymTeam).success).toBe(true)
  const team = (forms: string[], boxed: string[] = []) => checkRequirement({
    pokemon: [...forms.map((formId) => ({ formId, onBattleTeam: true })), ...boxed.map((formId) => ({ formId, onBattleTeam: false }))],
  } as RequirementData, violetGymTeam)
  expect(team([])).toBe(false)
  expect(team(['18', '22'])).toBe(false)
  expect(team(['18', '22', '227'], ['25'])).toBe(true)
  expect(team(['18', '22', '227', '25'])).toBe(false)
})

test('Levitate secretly qualifies each team slot without changing the three-Pokémon minimum', () => {
  const staravia = { formId: '397' }
  const gastly = { formId: '92', ability: 'levitate' }
  const mismagius = { formId: '429', ability: 'levitate' }
  const bronzong = { formId: '437', ability: 'levitate' }
  const eligible = (...team: { formId: string; ability?: string }[]) => checkRequirement({
    pokemon: team.map((pokemon) => ({ ...pokemon, onBattleTeam: true })),
  } as RequirementData, violetGymTeam)
  expect(eligible(staravia, gastly)).toBe(false)
  expect(eligible(staravia, gastly, mismagius)).toBe(true)
  expect(eligible(bronzong, gastly, mismagius)).toBe(true)
  expect(eligible(staravia, gastly, mismagius, { ...bronzong, ability: 'heatproof' })).toBe(false)
  expect(eligible(staravia, gastly, { formId: '437' })).toBe(false)
})

test('an equipped, usable Air Balloon qualifies a grounded team member', () => {
  const eligible = (heldItemId: string | null, ability?: string) => checkRequirement({
    pokemon: [{ formId: '18' }, { formId: '22' }, { formId: '25', heldItemId, ability }]
      .map((pokemon) => ({ ...pokemon, onBattleTeam: true })),
  } as RequirementData, violetGymTeam)
  expect(eligible('air-balloon')).toBe(true)
  expect(eligible('air-balloon', 'klutz')).toBe(false)
  expect(eligible(null)).toBe(false)
})

test('losing lift KOs a grounded Pokémon in any Violet wave, but not outside the gym', () => {
  const cases = [
    [VIOLET_GYM_ABE_BATTLE_ID, ['electric'], 'static', true],
    [VIOLET_GYM_ROD_BATTLE_ID, ['electric'], 'static', true],
    [VIOLET_GYM_FALKNER_BATTLE_ID, ['electric'], 'static', true],
    [VIOLET_GYM_FALKNER_BATTLE_ID, ['flying'], 'keen-eye', false],
    [VIOLET_GYM_FALKNER_BATTLE_ID, ['electric'], 'levitate', false],
    ['route-31', ['electric'], 'static', false],
  ] as const
  for (const [battleId, types, ability, disqualified] of cases) {
    const playerMon = makeBattlePokemon({ types: [...types], ability, heldItemId: 'air-balloon' })
    const state = makePveBattleState({ battleId, playerTeam: [playerMon] })
    const attack = () => applyPveEnemyDamage({
      state, playerMon, enemyMon: state.enemyTeam[0], enemyDamage: 5, enemyAttackType: 'normal',
    })
    expect(attack().enemyDamage).toBe(5)
    expect(playerMon.currentHp).toBe(115)
    const result = attack()
    expect(playerMon.heldItemId).toBeNull()
    expect(playerMon.currentHp).toBe(disqualified ? 0 : 110)
    expect(result.messages.join(' ').includes('disqualified')).toBe(disqualified)
    if (disqualified) {
      expect(applyBattleItemEffect({ pokemon: playerMon, battleEffect: { type: 'revive' } }).applied).toBe(false)
    }
  }
})

test('the three battles have the correct opponents, limits, and no individual payouts', () => {
  const targets = getRockPushObjectProofTargets(violetGymGridAdventure.settings)
  expect(targets.map(({ targetId }) => targetId)).toEqual([
    VIOLET_GYM_ABE_BATTLE_ID, VIOLET_GYM_ROD_BATTLE_ID, VIOLET_GYM_FALKNER_BATTLE_ID,
  ])
  const waves = targets.map(({ targetId }) => battles.find(({ id }) => id === targetId)!)
  expect(waves.map(({ trainerName, title }) => [trainerName, title])).toEqual([
    ['Abe', 'Bird Keeper'], ['Rod', 'Bird Keeper'], ['Falkner', 'Gym Leader'],
  ])
  expect(waves.map(({ maxPokemon, enemyTeam }) =>
    [maxPokemon, enemyTeam.map(({ speciesId, level }) => [speciesId, level])],
  )).toEqual([[1, [[22, 47]]], [1, [[18, 47]]], [3, [[227, 43], [85, 44], [18, 48]]]])
  expect(waves.map(({ trainerItems }) => trainerItems ?? [])).toEqual([
    [], [], [{ itemId: 'battle-hyper-potion', quantity: 1 }],
  ])
  for (const wave of waves) {
    expect(wave).toMatchObject({
      gridAdventureOnly: true, disableRewards: true, disableLossPayout: true, rewards: [],
      allowedPlayerTypes: ['flying'], allowedPlayerTypeExceptionAbilityId: 'levitate',
      allowedPlayerTypeExceptionItemId: 'air-balloon',
    })
  }
})

test('the grid requires a fresh win in every room before it can pay out', () => {
  const { settings } = violetGymGridAdventure
  expect(settings.lives).toBe(1)
  const targets = getRockPushObjectProofTargets(settings)
  const wins = Object.fromEntries(targets.map(({ key }) => [key, 1]))
  const wave = ['up', 'up', 'interact:up']
  const passDoor = ['up', 'up', 'up']
  const transcript = { kind: 'rock-push', moves: [...wave, ...passDoor, ...wave, ...passDoor, ...wave] }
  expect(verifyRockPushProof(settings, transcript, wins).solved).toBe(true)
  for (const { key } of targets) {
    expect(verifyRockPushProof(settings, transcript, { ...wins, [key]: 0 }).solved).toBe(false)
  }
  const skipAbe = { ...transcript, moves: ['up', 'up', ...passDoor, ...wave, ...passDoor, ...wave] }
  expect(verifyRockPushProof(settings, skipAbe, wins).solved).toBe(false)
})

test('wave progress uses this attempt only and any loss prevents finishing it', () => {
  const targets = getRockPushObjectProofTargets(violetGymGridAdventure.settings)
  const [abe, rod, falkner] = targets.map(({ targetId }) => targetId)
  const baselineWinCounts = Object.fromEntries(targets.map(({ key }) => [key, 5]))
  const baselineLossCounts = Object.fromEntries(targets.map(({ key }) => [key, 2]))
  const progress = (wins: number[], losses = [2, 2, 2]) => getOrderedBattleWaveProgress(
    targets,
    Object.fromEntries([abe, rod, falkner].map((id, i) => [id, { wins: wins[i], losses: losses[i] }])),
    baselineWinCounts,
    baselineLossCounts,
  )
  expect(progress([5, 5, 5])).toBe(0)
  expect(progress([6, 5, 5])).toBe(1)
  expect(progress([6, 6, 5])).toBe(2)
  expect(progress([6, 6, 6])).toBe(3)
  expect(progress([5, 6, 5])).toBeNull()
  expect(progress([7, 6, 5])).toBeNull()
  expect(progress([6, 6, 6], [2, 3, 2])).toBeNull()
})

test('gym trainers fill a similar fraction of a tile despite transparent sheet padding', async () => {
  const objects = violetGymGridAdventure.settings.screens!.flatMap(({ objects }) => objects || [])
  for (const object of objects) {
    const sprite = getGridOverworldSpriteAppearance(object.overworldSpriteId ?? 'trainer-bird-keeper')!
    expect(gridObjectPlacementSchema.safeParse(object).success).toBe(true)
    const { data, info } = await sharp(`public${sprite.src}`)
      .extract({ left: 0, top: 0, width: sprite.frameWidth, height: sprite.frameHeight })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    const rowsWithPixels = Array.from({ length: info.height }, (_, y) => y)
      .filter((y) => Array.from({ length: info.width }, (_, x) => x)
        .some((x) => data[(y * info.width + x) * 4 + 3] > 0))
    const height = rowsWithPixels.at(-1)! - rowsWithPixels[0] + 1
    const visualHeight = height * object.overworldSpriteScale! / sprite.frameHeight
    expect(visualHeight).toBeGreaterThan(0.85)
    expect(visualHeight).toBeLessThan(0.95)
  }
})

test('the Flyers entry criterion renders the standard Flying-type sprite', () => {
  const item = mapCriteriaToDisplayItem(violetGymTeam)
  const markup = renderToStaticMarkup(createElement('span', null, item.icon, item.label))
  expect(item.label).toContain('Flying-type')
  expect(markup.toLowerCase()).not.toContain('levitate')
  expect(markup).toContain('/sprites/types/default/3.avif')
})
