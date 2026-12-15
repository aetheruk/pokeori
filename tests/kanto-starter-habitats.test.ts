import { expect, test } from 'bun:test'
import { battles } from '@/data/battles'
import { fieldObservationGames } from '@/data/games/field-observation'
import { locations } from '@/data/locations'
import { tasks } from '@/data/tasks'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'

const starterHabitats = [
  {
    originalId: 'charmander-den', finalId: 'charmander-den-growlithe',
    taskId: 'growlithe-knows-the-way', name: '(Not) Cerulean Cave', species: [4, 46, 27, 41], recipe: 'dusty-charcoal-recipe',
  },
  {
    originalId: 'viridian-secret-garden', finalId: 'viridian-secret-garden-open',
    taskId: 'secret-garden-trust', name: 'Secret Garden', species: [1, 25, 13, 10], recipe: 'regular-seed-recipe',
  },
  {
    originalId: 'vermilion-squirtle-cove', finalId: 'vermilion-squirtle-cove-open',
    taskId: 'squirtle-cove-regular', name: 'Vermilion Cove', species: [7, 54, 129, 60], recipe: 'magic-water-recipe',
  },
]

test('Kanto Plant Store Room opens all three modes together with the same four weights', () => {
  const id = 'route-10-plant-store-room'
  const location = locations.find((entry) => entry.id === id)!
  const battle = battles.find((entry) => entry.id === `${id}-battle`)!
  const research = fieldObservationGames.find((entry) => entry.id === `${id}-field-observation`)!
  const pool = [[239, 35], [100, 30], [25, 30], [81, 5]].map(([speciesId, chance]) => ({
    speciesId, formId: String(speciesId), chance,
  }))
  const levelRange = { min: 12, max: 18 }
  for (const entry of [location, battle, research]) {
    expect(entry).toMatchObject({
      name: 'Kanto Plant Store Room',
      category: 'Kanto',
      subCategory: 'Cerulean City',
      requirements: [{ type: 'task_completed', targetId: 'route-10-such-devastation' }],
      background: '/backgrounds/power-plant.avif',
      rewards: [],
    })
  }
  expect(location.encounters).toEqual(pool)
  expect(location.levelRange).toEqual(levelRange)
  expect(battle).toMatchObject({ isWildBattle: true, maxPokemon: 1 })
  expect(battle.enemyTeam).toEqual(pool.map((slot) => ({ ...slot, level: levelRange })))
  expect(research.settings.levelRange).toEqual(levelRange)
  expect(research.settings.pokemonPool).toEqual(pool.map(({ chance, ...slot }) => ({ ...slot, weight: chance })))
})

for (const { originalId, finalId, taskId, name, species, recipe } of starterHabitats) {
  test(`${finalId} preserves the three-catch path and shares its final pool across Explore slots`, () => {
    const initial = locations.find(({ id }) => id === originalId)!
    const final = locations.find(({ id }) => id === finalId)!
    const task = tasks.find(({ id }) => id === taskId)!
    const battle = battles.find(({ id }) => id === `${finalId}-battle`)!
    const research = fieldObservationGames.find(({ id }) => id === `${finalId}-field-observation`)!
    expect(task.requirements).toContainEqual({
      type: 'location_encounter_result', targetId: originalId, count: 3,
    })
    expect(initial.encounters).toEqual([{ speciesId: species[0], formId: String(species[0]), chance: 100 }])
    expect(initial.criteria).toHaveLength(1)
    expect(initial.name).toBe(name)
    expect(final.overrides).toBe(originalId)
    expect(final.criteria).toEqual([])
    expect(final.rewards).toEqual([{ type: 'task_complete', targetId: recipe, dropChance: 12 }])
    const pool = species.map((speciesId, i) => ({ speciesId, formId: String(speciesId), chance: i === 0 ? 10 : 30 }))
    expect(final.encounters).toEqual(pool)
    expect(battle).toMatchObject({ isWildBattle: true, maxPokemon: 1, rewards: [] })
    expect(battle.rewards).toEqual([])
    expect(research.rewards).toEqual([])
    expect(final.levelRange).toBeDefined()
    const levelRange = final.levelRange!
    expect(battle.enemyTeam).toEqual(pool.map((slot) => ({ ...slot, level: levelRange })))
    expect(research.settings.levelRange).toEqual(levelRange)
    expect(research.settings.pokemonPool).toEqual(pool.map(({ chance, ...slot }) => ({ ...slot, weight: chance })))
    for (const entry of [final, battle, research]) {
      expect(entry).toMatchObject({
        name, category: 'Kanto', subCategory: initial.subCategory,
        background: initial.background, requirements: [{ type: 'task_completed', targetId: taskId }],
      })
      const unlocked = (completed: boolean) => entry.requirements.every((condition) => checkRequirement({
        completedTasks: completed ? [{ taskId, count: 1 }] : [],
      } as RequirementData, condition))
      expect(unlocked(false)).toBe(false)
      expect(unlocked(true)).toBe(true)
    }
  })
}
