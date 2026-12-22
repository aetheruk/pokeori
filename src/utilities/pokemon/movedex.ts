import { items, type Item } from '@/data/items'
import { getAllMoves } from '@/data/moves'
import type { MoveConfig } from '@/data/moves/types'
import pokemonData from '@/data/pokemon-data'
import { getMoveDisplayType } from '@/utilities/pokemon/move-display'

export type MoveDexEntry = {
  move: MoveConfig
  item: Item
  itemId: string
  moveType: ReturnType<typeof getMoveDisplayType>
}

export type MoveDexLearner = {
  speciesId: number
  form: {
    id: string
    name: string
  }
}

const ALL_MOVES_BY_ID = Object.fromEntries(
  getAllMoves().map((move) => [move.id, move]),
)

export const ALL_MOVE_DEX_ENTRIES: MoveDexEntry[] = items
  .filter((item) => item.category === 'tm' && !!item.moveId)
  .map((item) => {
    const move = ALL_MOVES_BY_ID[item.moveId!]
    if (!move || !item.moveId) return null

    return {
      move,
      item,
      itemId: item.id,
      moveType: getMoveDisplayType(move),
    }
  })
  .filter((entry): entry is MoveDexEntry => !!entry)
  .sort((a, b) => {
    const typeDiff = a.moveType.localeCompare(b.moveType)
    if (typeDiff !== 0) return typeDiff
    return a.move.name.localeCompare(b.move.name)
  })

export function getMoveTypeLabel(type: string) {
  if (type === 'random') return 'Random'
  return type.charAt(0).toUpperCase() + type.slice(1)
}

export function getMoveLearnersForMove(move: MoveConfig): {
  learners: MoveDexLearner[]
  allPokemon: boolean
} {
  const allowedForms = new Set(move.formId?.map((formId) => String(formId)) ?? [])
  const learners: MoveDexLearner[] = []

  for (const species of pokemonData) {
    for (const form of species.forms) {
      if (!allowedForms.has(String(form.id))) continue
      if (
        move.excludedFormIds?.some(
          (excludedFormId) => String(excludedFormId) === String(form.id),
        )
      ) {
        continue
      }

      learners.push({
        speciesId: species.id,
        form: {
          id: String(form.id),
          name: form.name,
        },
      })
    }
  }

  return {
    learners: learners.sort((a, b) => {
      if (a.speciesId !== b.speciesId) return a.speciesId - b.speciesId
      return Number(a.form.id) - Number(b.form.id)
    }),
    allPokemon: false,
  }
}
