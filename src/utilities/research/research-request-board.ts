import { fieldObservationGames } from '@/data/games/field-observation'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { checkRequirement, type RequirementData } from '@/utilities/requirements'
import { analyzeRequirements } from '@/utilities/requirements/analysis'
import type { TaskCondition } from '@/data/tasks/types'
import type { ResearchRequestSubject } from '@/data/research-requests'
import { getResearchRequestFormId } from './research-requests'

const habitatGames = fieldObservationGames.filter(
  (game) => game.category !== "Secret" && !game.expeditionOnly && !game.gridAdventureOnly && !game.isRandomEvent && !game.daily,
)

export const researchBoardDataKeys = analyzeRequirements(habitatGames.flatMap((game) => [
  ...game.requirements,
  ...(game.criteria || []),
  ...game.settings.pokemonPool.flatMap((entry) => entry.requirements || []),
]))

export function getResearchRequestSubjects(data: RequirementData): ResearchRequestSubject[] {
  const caught = new Map(data.pokedex.filter((row) => row.caught).map((row) => [row.formId, row]))
  const subjects = new Map<string, ResearchRequestSubject>()
  for (const game of habitatGames) {
    const context = { category: game.category, subCategory: game.subCategory }
    // Time windows govern when a run counts, not whether a species has a permanent habitat.
    const meets = (condition: TaskCondition): boolean => condition.type === 'time_range'
      || (condition.type === 'any_of'
        ? (condition.conditions || []).some(meets)
        : checkRequirement(data, condition, context))
    if ((game.hide && data.completedTasks.some((task) => task.taskId === game.hide && task.count > 0))
        || !game.requirements.every(meets) || !(game.criteria || []).every(meets)) continue
    for (const entry of game.settings.pokemonPool) {
      const formId = getResearchRequestFormId(entry)
      const row = caught.get(formId)
      if (!row || entry.weight <= 0 || !(entry.requirements || []).every(meets)) continue
      const form = getPokemonForm(formId)
      if (!form || form.is_legendary || form.is_mythical) continue
      const habitat = game.name === 'Field Observation' ? game.subCategory || game.category : game.name
      const subject = subjects.get(formId)
      if (subject) {
        if (!subject.habitats.includes(habitat)) subject.habitats.push(habitat)
      } else {
        subjects.set(formId, {
          speciesId: row.speciesId, formId, name: form.name,
          researchLevel: row.researchLevel || 0, habitats: [habitat],
        })
      }
    }
  }
  return [...subjects.values()]
}
