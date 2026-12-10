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
  stat: ResearchCompareStat
  isHighest: boolean
}

const stats: ResearchCompareStat[] = [
  'height', 'weight', 'hp', 'attack', 'defense', 'specialAttack', 'specialDefense', 'speed',
]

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

  const chooseOpponent = (pool: CompareSubject[]) => {
    const options = pool.flatMap((opponent) => {
      if (opponent.speciesId === target.speciesId) return []
      const form = getForm(opponent)
      if (!form) return []
      const comparable = stats.filter((stat) => {
        const a = getStat(targetForm, stat)
        const b = getStat(form, stat)
        return Number.isFinite(a) && Number.isFinite(b) && a !== b
      })
      return comparable.length ? [{ opponent, form, comparable }] : []
    })
    return options[Math.floor(random() * options.length)]
  }
  // The research target stays local. A single-species habitat can still use a
  // common comparison specimen rather than presenting two identical answers.
  const selected = chooseOpponent(eligible) ??
    chooseOpponent([16, 19, 41, 25].map((speciesId) => ({ speciesId })))
  if (!selected) return undefined
  const { opponent, form, comparable } = selected
  const stat = comparable[Math.floor(random() * comparable.length)]
  const slots = [
    { speciesId: target.speciesId, formId: targetForm.id },
    { speciesId: opponent.speciesId, formId: form.id },
  ]
  if (random() < 0.5) slots.reverse()
  return {
    gameType: 'field-research-compare',
    pokemon: slots.map(({ speciesId }) => speciesId),
    formIds: slots.map(({ formId }) => formId),
    stat,
    isHighest: getStat(targetForm, stat) > getStat(form, stat),
  }
}
