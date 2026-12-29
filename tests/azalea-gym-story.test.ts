import { describe, expect, test } from 'bun:test'
import { getTaskById } from '@/data/tasks'
import { battles } from '@/data/battles'
import { items } from '@/data/items'
import { getMove } from '@/data/moves'
import { getGameById } from '@/data/games'
import { getIcon } from '@/data/user/icons'
import { journalEntries } from '@/data/journal/journey-journal'
import { AZALEA_SLOW_SUCCESS_TASK_ID } from '@/data/slowpoke-well'
import { KURT_WORKSHOP_TASK_ID } from '@/data/kurt-workshop'
import {
  AZALEA_TALK_OF_THE_TOWN_TASK_ID, AZALEA_GYM_TRIAL_ID, AZALEA_GYM_BUGSY_BATTLE_ID,
  AZALEA_SPINARAK_ICON_ID, azaleaGymIcon, azaleaGymTeam, azaleaGymTrialWin,
} from '@/data/johto-azalea-gym'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { checkTaskRequirements } from '@/utilities/tasks/task-logic'
import { taskConditionSchema } from '@/data/games/schemas'

const stamp = (taskId: string) => ({ taskId, count: 1, completedAt: '2026-12-29T00:00:00Z' })
const data = (d: Partial<RequirementData>) => d as RequirementData
const talk = getTaskById(AZALEA_TALK_OF_THE_TOWN_TASK_ID)!
const gym = battles.find(b => b.id === AZALEA_GYM_BUGSY_BATTLE_ID)!

describe('Azalea Gym story and rules', () => {
  test('Talk of the Town appears alongside Kurt’s Workshop, not after it', () => {
    const before = data({ completedTasks: [] })
    const after = data({ completedTasks: [stamp(AZALEA_SLOW_SUCCESS_TASK_ID)] })
    expect(checkTaskRequirements(before, talk)).toBe(false)
    expect(checkTaskRequirements(after, talk)).toBe(true)
    expect(checkTaskRequirements(after, getTaskById(KURT_WORKSHOP_TASK_ID)!)).toBe(true)
    expect(talk).toMatchObject({ name: 'Talk of the Town', icon: { type: 'trainer', id: 'gym-johto-bugsy' }, subCategory: 'Azalea Town', repeatable: false })
    expect(talk.rewards).toContainEqual({ type: 'icon', targetId: AZALEA_SPINARAK_ICON_ID, quantity: 1, secret: true })
    expect(getIcon(AZALEA_SPINARAK_ICON_ID)).toMatchObject({ source: { type: 'pokemon', id: '167' } })
    expect(talk.exitModal?.message).toContain('Spinarak costume')
    expect(journalEntries.findIndex(e => e.taskId === talk.id)).toBeGreaterThan(journalEntries.findIndex(e => e.taskId === AZALEA_SLOW_SUCCESS_TASK_ID))
  })

  test('the player must equip Spinarak for the trial; only Bug types can battle Bugsy', () => {
    expect(taskConditionSchema.safeParse(azaleaGymTeam).success).toBe(true)
    expect(taskConditionSchema.safeParse(azaleaGymIcon).success).toBe(true)
    const eligible = (forms: string[], boxed: string[] = []) => checkRequirement(data({
      pokemon: [...forms.map(formId => ({ formId, onBattleTeam: true })), ...boxed.map(formId => ({ formId, onBattleTeam: false }))] as RequirementData['pokemon'],
    }), azaleaGymTeam)
    expect(eligible([])).toBe(false)
    expect(eligible(['123'])).toBe(true)
    expect(eligible(['123', '12', '15', '167'], ['25'])).toBe(true)
    expect(eligible(['123', '12', '15', '25'])).toBe(false)
    expect(checkRequirement(data({ user: { icon: AZALEA_SPINARAK_ICON_ID } as RequirementData['user'] }), azaleaGymIcon)).toBe(true)
    expect(checkRequirement(data({ user: { icon: 'trainer-red' } as RequirementData['user'] }), azaleaGymIcon)).toBe(false)
  })

  test('Bugsy remains a separate retryable challenge until won', () => {
    expect(gym).toMatchObject({ trainerClassId: 'gym-johto-bugsy', allowedPlayerTypes: ['bug'], criteria: [azaleaGymTeam], maxPokemon: 3, levelCap: 50 })
    expect(gym.gridAdventureOnly).not.toBe(true)
    expect(gym.enemyTeam.map(p => [p.speciesId, p.level])).toEqual([[123, 50], [12, 45], [15, 45]])
    for (const p of gym.enemyTeam) {
      expect(p.aiMoves).toContain('shed')
      expect(Object.values(p.ivs!).every(iv => iv >= 0 && iv <= 31)).toBe(true)
      expect(Object.values(p.evs!).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(510)
      expect(p.aiMoves!.every(id => !!getMove(id))).toBe(true)
    }
    const eligible = (trialWins: number, wins: number, losses: number) => gym.requirements.every(r => checkRequirement(data({
      gameResults: [{ gameId: AZALEA_GYM_TRIAL_ID, wins: trialWins, losses: 1 }],
      battleResults: [{ battleId: gym.id, wins, losses }],
    }), r))
    expect(eligible(0, 0, 0)).toBe(false)
    expect(eligible(1, 0, 0)).toBe(true)
    expect(eligible(1, 0, 12)).toBe(true)
    expect(eligible(1, 1, 12)).toBe(false)
    expect(gym.rewards.map(r => r.targetId)).toEqual(['badge-johto-hive', 'tm-shed'])
    expect(items.find(i => i.id === 'tm-shed')).toMatchObject({ category: 'tm', moveId: 'shed' })
    const trial = getGameById(AZALEA_GYM_TRIAL_ID)!
    expect(trial.requirements).toContainEqual({ ...azaleaGymTrialWin, inverse: true })
    expect(trial.criteria).toEqual([azaleaGymIcon])
    const trialEligible = (forms: string[], icon: string) => trial.criteria!.every(r => checkRequirement(data({
      user: { icon } as RequirementData['user'],
      pokemon: forms.map(formId => ({ formId, onBattleTeam: true })) as RequirementData['pokemon'],
    }), r))
    expect(trialEligible(['25', '123'], AZALEA_SPINARAK_ICON_ID)).toBe(true)
    expect(trialEligible(['25'], AZALEA_SPINARAK_ICON_ID)).toBe(true)
    expect(trialEligible([], AZALEA_SPINARAK_ICON_ID)).toBe(true)
    expect(trialEligible(['123'], 'trainer-red')).toBe(false)
  })
})
