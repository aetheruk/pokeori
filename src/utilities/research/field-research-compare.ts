import { getPokemonForm, getPokemonSpecies } from '@/utilities/pokemon/pokedex'

const statKeys = {
  hp: 'hp',
  attack: 'attack',
  defense: 'defense',
  specialAttack: 'special-attack',
  specialDefense: 'special-defense',
  speed: 'speed',
} as const

export type ResearchCompareStat = 'height' | 'weight' | keyof typeof statKeys
type CompareSubject = { speciesId: number; formId?: string }
type CompareForm = NonNullable<ReturnType<typeof getPokemonForm>>

export interface FieldResearchCompareRound {
  gameType: 'field-research-compare'
  pokemon: number[]
  formIds: string[]
  /** Present only for a shiny sighting; ordinary rounds do not expose the answer. */
  shinyFormId?: string
  stat: ResearchCompareStat
  isHighest: boolean
}

const stats: ResearchCompareStat[] = [
  'height', 'weight', 'hp', 'attack', 'defense', 'specialAttack', 'specialDefense', 'speed',
]
const MAX_COMPARE_CHOICES = 6

function shuffle<T>(items: T[], random: () => number): T[] {
  const shuffled = [...items]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

function getStat(form: CompareForm, stat: ResearchCompareStat) {
  return stat === 'height' || stat === 'weight' ? form[stat] : form.stats[statKeys[stat]]
}

function getForm({ speciesId, formId }: CompareSubject) {
  return (formId ? getPokemonForm(formId) : null) ?? getPokemonSpecies(speciesId)
}

export function createFieldResearchCompareRound(
  target: CompareSubject,
  eligible: CompareSubject[],
  random: () => number = Math.random,
): FieldResearchCompareRound | undefined {
  const targetForm = getForm(target)
  if (!targetForm) return undefined

  const chooseQuestion = (pool: CompareSubject[]) => {
    const forms = pool.flatMap((opponent) => {
      if (opponent.speciesId === target.speciesId) return []
      const form = getForm(opponent)
      return form ? [{ speciesId: opponent.speciesId, form }] : []
    })
    const questions = stats.flatMap((stat) => {
      const targetValue = getStat(targetForm, stat)
      if (!Number.isFinite(targetValue)) return []
      return [true, false].flatMap((isHighest) => {
        const decoys = forms.filter(({ form }) => {
          const value = getStat(form, stat)
          return Number.isFinite(value) && (isHighest ? value < targetValue : value > targetValue)
        })
        const size = Math.min(MAX_COMPARE_CHOICES - 1, new Set(decoys.map(({ speciesId }) => speciesId)).size)
        return size ? [{ stat, isHighest, decoys, size }] : []
      })
    })
    if (!questions.length) return undefined
    const largest = Math.max(...questions.map(({ size }) => size))
    const candidates = questions.filter(({ size }) => size === largest)
    return candidates[Math.floor(random() * candidates.length)]
  }
  // The research target stays local. A single-species habitat can still use a
  // common comparison specimen rather than presenting two identical answers.
  const selected = chooseQuestion(eligible) ??
    chooseQuestion([16, 19, 41, 25].map((speciesId) => ({ speciesId })))
  if (!selected) return undefined
  const slots = [{ speciesId: target.speciesId, formId: targetForm.id }]
  const seen = new Set([target.speciesId])
  for (const { speciesId, form } of shuffle(selected.decoys, random)) {
    if (seen.has(speciesId)) continue
    seen.add(speciesId)
    slots.push({ speciesId, formId: form.id })
    if (slots.length === MAX_COMPARE_CHOICES) break
  }
  const choices = shuffle(slots, random)
  return {
    gameType: 'field-research-compare',
    pokemon: choices.map(({ speciesId }) => speciesId),
    formIds: choices.map(({ formId }) => formId),
    stat: selected.stat,
    isHighest: selected.isHighest,
  }
}

/** The rarity roll happens after question generation; keep the selected form in sync. */
export function applyFieldResearchCompareShiny(
  round: FieldResearchCompareRound,
  subject: CompareSubject & { shiny?: boolean },
): FieldResearchCompareRound {
  const index = round.pokemon.indexOf(subject.speciesId)
  const shinyFormId = subject.shiny && index >= 0 ? round.formIds[index] : undefined
  return { ...round, ...(shinyFormId ? { shinyFormId } : {}) }
}
