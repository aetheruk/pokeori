import { describe, expect, test } from 'bun:test'

import { battles } from '@/data/battles'
import { getTrainerBattleResultDialogue } from '@/data/battles/trainer-result-dialogue'

describe('trainer battle result dialogue', () => {
  test('the Azalea rematch uses Silver’s guarded, pre-reveal dialogue for both outcomes', () => {
    const battle = battles.find(({ id }) => id === 'azalea-red-haired-boy-battle')
    expect(battle?.trainerName).toBe('Red-Haired Boy')
    expect(getTrainerBattleResultDialogue(battle)).toEqual({
      winMessage: 'Tch… Not again! How are you this strong?!',
      loseMessage: 'Hah! You got lucky back in that cave. Not this time.',
    })
  })

  test('Gym Trainer Luis has trainer-win dialogue when the player loses', () => {
    const battle = battles.find(({ id }) => id === 'cerulean-gym-swimmer')
    const dialogue = getTrainerBattleResultDialogue(battle)

    expect(dialogue.loseMessage).toContain('win for my team')
  })

  test('Ray Choo has authored win and loss messages with his name substituted', () => {
    const battle = battles.find(({ id }) => id === 'det-ray-choo-skill-test')
    const dialogue = getTrainerBattleResultDialogue(battle)

    expect(dialogue.loseMessage).toBe(
      'Hmm, I’m not sure you’re ready for this Ray Choo.',
    )
    expect(dialogue.winMessage).toBe(
      'Magnificent Work Ray Choo! I see a bit of my younger self in you.',
    )
  })

  test('Ariana’s Chronicle ambush drill has authored victory and defeat dialogue', () => {
    const battle = battles.find(({ id }) => id === 'rocket-chronicle-ambush-drill')
    const dialogue = getTrainerBattleResultDialogue(battle)

    expect(dialogue.winMessage).toBe(
      "You went a few rounds against me, I'm impressed.",
    )
    expect(dialogue.loseMessage).toBe(
      'Impeccable performance.',
    )
  })

  test('Ray Choo’s Chronicle battle has authored victory and defeat dialogue', () => {
    const battle = battles.find(({ id }) => id === 'choo-chronicle-gate-grunt-battle')
    const dialogue = getTrainerBattleResultDialogue(battle)

    expect(dialogue.winMessage).toBe(
      'Sorry boy, Now’s not the time.',
    )
    expect(dialogue.loseMessage).toBe(
      'A minor setback.',
    )
  })
})
