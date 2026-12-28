import { describe, expect, test } from 'bun:test'
import { getFormattedRewards } from '@/components/game/features/explore/ExploreModalHelpers'
import { getGameById } from '@/data/games'
import { getTaskById } from '@/data/tasks'
import { getTitle } from '@/data/user/titles'
import { getOverworldSpriteSheet } from '@/data/games/overworld-sprites'
import { validateGameItem } from '@/data/games/schemas'
import { slowpokeRoundupGames, slowpokeRoundupSettings, slowpokeRoundupEndlessSettings } from '@/data/games/maze-chase/slowpoke-roundup'
import { AZALEA_SLOWPOKE_SOLUTION_TASK_ID, AZALEA_SLOW_SUCCESS_TASK_ID, SLOWPOKE_CHASING_TAIL_TASK_ID, SLOWPOKE_ROUNDUP_GAME_ID, SLOWPOKE_ROUNDUP_ENDLESS_GAME_ID } from '@/data/slowpoke-well'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { getVerifiedScoreRewards } from '@/utilities/research/endless-milestones'
import { createMazeState, mazePosition, getMazeVisibleCollectibles, getVerifiedMazeResult, replayMaze, stepMaze, validateMazeSettings, type MazeProof, type MazeRound } from '@/utilities/research/maze-chase'
import { journalEntries } from '@/data/journal/journey-journal'
import { roundupEndlessInputs, roundupEndlessTick, roundupStoryInputs, roundupStoryTick, roundupMasteryInputs, roundupMasteryTick } from './fixtures/slowpoke-roundup-routes'

const round: MazeRound = { kind: 'maze-chase', version: 1, seed: 42 }
const startTime = 1000
const stamp = (taskId: string) => ({ taskId, completedAt: '2026-12-28T20:00:00Z', count: 1 })
const eligible = (requirements: Parameters<typeof checkRequirement>[1][], data: Partial<RequirementData>) =>
  requirements.every(req => checkRequirement(data as RequirementData, req))

describe('Slowpoke Roundup', () => {
  test('Kurt’s quest follows Chasing Tail; retry before victory, then endless and Slow Success unlock', () => {
    const task = getTaskById(AZALEA_SLOWPOKE_SOLUTION_TASK_ID)!
    const followUp = getTaskById(AZALEA_SLOW_SUCCESS_TASK_ID)!
    const story = getGameById(SLOWPOKE_ROUNDUP_GAME_ID)!
    const endless = getGameById(SLOWPOKE_ROUNDUP_ENDLESS_GAME_ID)!
    expect(task).toMatchObject({ name: 'A Slowpoke Solution', category: 'Johto', subCategory: 'Azalea Town', icon: { type: 'trainer', id: 'kurt' }, completeButtonText: 'Explain' })
    expect(task.enterModal?.map(node => node.buttons[0]?.text)).toEqual(['Mention the trainers', 'I don’t believe it.', 'Go on…', 'I guess.'])
    expect(eligible(task.requirements, { completedTasks: [] })).toBe(false)
    expect(eligible(task.requirements, { completedTasks: [stamp(SLOWPOKE_CHASING_TAIL_TASK_ID)] })).toBe(true)
    const tasks = [stamp(SLOWPOKE_CHASING_TAIL_TASK_ID), stamp(task.id)]
    expect(eligible(story.requirements, { completedTasks: [tasks[0]] })).toBe(false)
    for (const wins of [0, 1]) {
      const data = { completedTasks: tasks, gameResults: [{ gameId: story.id, wins, losses: 1 }] }
      expect(eligible(story.requirements, data)).toBe(wins === 0)
      expect(eligible(endless.requirements, data)).toBe(wins === 1)
      expect(eligible(followUp.requirements, data)).toBe(wins === 1)
    }
    expect(story).toMatchObject({ isEligibleForReplay: false, subCategory: 'Slowpoke Well' })
    expect(endless).toMatchObject({ isEligibleForReplay: true, subCategory: 'Slowpoke Well' })
    expect(followUp).toMatchObject({ name: 'Slow Success', subCategory: 'Azalea Town', rewards: [{ type: 'xp', skill: 'catching', quantity: 1000 }] })
    expect(followUp.exitModal?.message).toContain('workshop')
    expect(journalEntries.findIndex(e => e.taskId === followUp.id)).toBeGreaterThan(journalEntries.findIndex(e => e.taskId === task.id))
    expect(getGameById('gem-chase-test')).toBeFalsy()
    expect(getGameById('gem-chase-endless-test')).toBeFalsy()
  })

  test('both configurations have real overworld Pokémon, single-contact loss and valid geometry', () => {
    for (const game of slowpokeRoundupGames) {
      const settings = game.settings.mazeChase
      expect(validateGameItem(game).success).toBe(true)
      expect(validateMazeSettings(settings)).toBe(true)
      expect(settings.collectiblePokemon?.formId).toBe('79')
      expect(settings.enemies.map(e => e.formId)).toEqual(['90', '90', '91'])
      expect(settings.collision).toBe('instant')
      expect(settings.lives).toBe(1)
      for (const id of ['79','90','91']) expect(getOverworldSpriteSheet(id)).not.toBeNull()
    }
    expect(slowpokeRoundupSettings.collectibles).toHaveLength(30)
    expect(slowpokeRoundupSettings.requiredCollectibles).toBe(30)
    expect(slowpokeRoundupEndlessSettings.endless?.targetScore).toBeUndefined()
    expect(slowpokeRoundupEndlessSettings.enemies.every((e,i) => e.moveTicks < slowpokeRoundupSettings.enemies[i].moveTicks)).toBe(true)
  })

  test('the faster pursuers close in and catch a stationary player in both modes', () => {
    for (const [settings, expectedEnemyTicks] of [[slowpokeRoundupSettings, 4], [slowpokeRoundupEndlessSettings, 3]] as const) {
      expect(settings.playerMoveTicks).toBe(2)
      expect(settings.enemies.map(e => e.behavior)).toEqual(['chase', 'chase', 'ambush'])
      expect(settings.enemies.every(e => e.moveTicks === expectedEnemyTicks)).toBe(true)
      let state = createMazeState({ ...settings, initialDirection: 'left' }, 42)
      for (let i = 0; i < 100 && state.status === 'playing'; i++) state = stepMaze(settings, 90, state, 'left')
      expect(state.status).toBe('lost')
      expect(state.tick).toBeLessThan(70)
      const first = stepMaze(settings, 90, createMazeState(settings, 42), 'right')
      expect(mazePosition(first.player)).toEqual({ x: 1.5, y: 11 })
      const second = stepMaze(settings, 90, first, 'right')
      expect(mazePosition(second.player)).toEqual({ x: 2, y: 11 })
    }
  })

  test('Explore reward preview shows remaining one-time milestones without promising repeat payouts', () => {
    const game = slowpokeRoundupGames[1]
    const item = { ...game, type: 'game', originalData: game }
    const rewards = (highScore: number) => getFormattedRewards(item, {
      gameResults: [{ gameId: game.id, wins: 0, losses: 1, highScore }],
      inventory: [], pokemon: [],
    } as unknown as RequirementData, []) ?? []
    const initial = rewards(0)
    expect(initial.map((r: { subLabel?: string }) => r.subLabel)).toEqual(['Score 100+ pts | One-time', 'Score 250+ pts | One-time', 'Score 500+ pts | One-time'])
    expect(rewards(100).map((r: { subLabel?: string }) => r.subLabel)).toEqual(['Score 250+ pts | One-time', 'Score 500+ pts | One-time'])
    expect(rewards(500)).toEqual([])
  })

  test('story route collects all 30 and server rejects partial or premature settlement', () => {
    const proof: MazeProof = { kind: 'maze-chase', version: 1, startTime, tick: roundupStoryTick, inputs: roundupStoryInputs }
    const state = getVerifiedMazeResult(slowpokeRoundupSettings, 90, round, startTime, startTime + roundupStoryTick * 100, proof, true)
    expect(state).toMatchObject({ status: 'won', score: 30, lives: 1 })
    expect(state?.collected).toHaveLength(30)
    expect(getVerifiedMazeResult(slowpokeRoundupSettings, 90, round, startTime, startTime + 1000, proof, true)).toBeNull()
    expect(getVerifiedMazeResult(slowpokeRoundupSettings, 90, round, startTime, startTime + roundupStoryTick * 100, { ...proof, tick: roundupStoryTick - 2 }, true)).toBeNull()
  })

  test('endless scoring crosses all milestones then banks verified rewards on a loss, once per player', () => {
    const shortProof: MazeProof = { kind: 'maze-chase', version: 1, startTime, tick: roundupEndlessTick, inputs: roundupEndlessInputs }
    expect(replayMaze(slowpokeRoundupEndlessSettings, 1800, round, startTime, shortProof)).toMatchObject({ status: 'playing', score: 50, lives: 1 })
    const proof: MazeProof = { kind: 'maze-chase', version: 1, startTime, tick: roundupMasteryTick, inputs: roundupMasteryInputs }
    let state = replayMaze(slowpokeRoundupEndlessSettings, 1800, round, startTime, proof)!
    expect(state).toMatchObject({ status: 'playing', score: 500, lives: 1 })
    expect(getMazeVisibleCollectibles(slowpokeRoundupEndlessSettings,state).length).toBeGreaterThan(0)
    expect(getVerifiedMazeResult(slowpokeRoundupEndlessSettings, 1800, round, startTime, startTime + roundupMasteryTick * 100, proof, true)).toBeNull()
    // The last direction continues until one of the pursuers catches the player.
    for (let i = 0; i < 1000 && state.status === 'playing'; i++) state = stepMaze(slowpokeRoundupEndlessSettings, 1800, state)
    expect(state.status).toBe('lost')
    const result = getVerifiedMazeResult(slowpokeRoundupEndlessSettings, 1800, round, startTime, startTime + state.tick * 100, { ...proof, tick: state.tick }, false)
    expect(result?.score).toBeGreaterThanOrEqual(500)
    const config = slowpokeRoundupGames[1].settings.scoreRewards!
    const king = { type: 'item', targetId: 'kings-rock', quantity: 1 } as const
    const icon = { type: 'icon', targetId: 'pokemon-79' } as const
    const title = { type: 'title', targetId: 'slow-and-tasty' } as const
    expect(getTitle('slow-and-tasty')?.name).toBe('Slow & Tasty')
    expect(getVerifiedScoreRewards(config, 90, false)).toEqual([])
    expect(getVerifiedScoreRewards(config, 100, false)).toEqual([king])
    expect(getVerifiedScoreRewards(config, 250, false, [], 100)).toEqual([icon])
    expect(getVerifiedScoreRewards(config, result!.score, false, [], 250)).toEqual([title])
    expect(getVerifiedScoreRewards(config, result!.score, false, [], 500)).toEqual([])
  })
})
