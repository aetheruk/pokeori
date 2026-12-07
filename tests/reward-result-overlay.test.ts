import { describe, expect, test } from 'bun:test'
import { usesDirectChatExit } from '@/components/game/features/explore/task-result-flow'
import { cherrygroveCityTasks } from '@/data/tasks/entries/cherrygrove-city'
import {
  getRewardResultInitialStep,
  getRewardResultFirstStep,
  getRewardResultExitModalQueue,
  shouldShowRewardResultSecondaryAction,
  type GenericResult,
} from '@/components/game/shared/RewardResultOverlay'

describe('reward result exit modal ordering', () => {
  test('ordinary chats skip results but The Dunnest Sparce opts in', () => {
    const task = cherrygroveCityTasks.find((entry) => entry.id === 'cherrygrove-the-dunnest-sparce')!
    expect(task.chat).toBe(true)
    expect(task.exitModal).toBeDefined()
    expect(usesDirectChatExit(task)).toBe(false)
    expect(usesDirectChatExit({ ...task, showCompletionResults: undefined })).toBe(true)

    const result = { success: true, exitModal: task.exitModal }
    expect(getRewardResultFirstStep(result)).toBe('exit-modal')
    expect(getRewardResultInitialStep(result)).toBe('summary')
  })

  test('opens currency-only results directly on the summary step', () => {
    expect(
      getRewardResultInitialStep({
        success: true,
        summary: {
          xp: {},
          items: [],
          pokemon: [],
          currency: [{ type: 'fun-tokens', quantity: 120 }],
          cards: [],
        },
      }),
    ).toBe('summary')
  })

  test('keeps card and level-up reveals ahead of the summary', () => {
    expect(
      getRewardResultInitialStep({
        success: true,
        summary: {
          xp: {},
          items: [],
          pokemon: [],
          currency: [],
          cards: [{ id: 'base1-1', discarded: false }],
          levelUp: { newLevel: 2 },
        },
      }),
    ).toBe('level-up')
    expect(
      getRewardResultInitialStep({
        success: true,
        summary: {
          xp: {},
          items: [],
          pokemon: [],
          currency: [],
          cards: [{ id: 'base1-1', discarded: false }],
        },
      }),
    ).toBe('cards')
  })

  test('opens research breakthroughs before the reward summary', () => {
    expect(
      getRewardResultInitialStep({
        success: true,
        summary: {
          xp: {},
          items: [],
          pokemon: [],
          currency: [],
          cards: [],
          researchBreakthroughs: [
            {
              formId: '25',
              pokemonName: 'Pikachu',
              newLevel: 1,
              skillXpGranted: 0,
            },
          ],
        },
      }),
    ).toBe('research-breakthrough')
  })

  test('shows exit dialogue before level-ups and other reward results', () => {
    expect(
      getRewardResultFirstStep({
        success: true,
        exitModal: {
          title: 'A local trainer',
          message: 'Good battle.',
          closeButtonText: 'Continue',
        },
        rewards: {
          xp: {},
          items: [],
          pokemon: [],
          currency: [],
          cards: [],
          levelUp: { newLevel: 2 },
        },
      }),
    ).toBe('exit-modal')
  })

  test('shows the completed task modal before task-complete reward modals', () => {
    const result: GenericResult = {
      success: true,
      exitModal: {
        title: 'Bug Maniac',
        message: 'THE BUG GOD IS PLEASED!',
        closeButtonText: 'Take Manual',
      },
      rewards: {
        xp: {},
        items: [],
        pokemon: [],
        currency: [],
        cards: [],
        taskExitModals: [
          {
            title: 'Crafting Recipe Unlocked',
            message: 'You unlocked the Net Ball crafting recipe.',
            closeButtonText: 'Got it',
          },
        ],
      },
    }

    expect(getRewardResultExitModalQueue(result).map((modal) => modal.title)).toEqual([
      'Bug Maniac',
      'Crafting Recipe Unlocked',
    ])
  })

  test('hides secondary actions while task exit modals are queued', () => {
    const resultWithExitModal: GenericResult = {
      success: true,
      rewards: {
        xp: {},
        items: [],
        pokemon: [],
        currency: [],
        cards: [],
        taskExitModals: [
          {
            title: 'Another Zubat',
            message: 'Hey look, a Zubat.',
            closeButtonText: 'Note Zubat',
          },
        ],
      },
    }
    const resultWithoutExitModal: GenericResult = {
      success: true,
      rewards: {
        xp: {},
        items: [],
        pokemon: [],
        currency: [],
        cards: [],
      },
    }

    expect(shouldShowRewardResultSecondaryAction(resultWithExitModal)).toBe(false)
    expect(shouldShowRewardResultSecondaryAction(resultWithoutExitModal)).toBe(true)
  })
})
