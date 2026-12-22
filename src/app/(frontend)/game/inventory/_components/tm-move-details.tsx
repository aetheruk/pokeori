'use client'

import { useMemo } from 'react'
import { MoveFieldNote } from '@/components/game/moves/move-field-note'
import { MoveLearnerList } from '@/components/game/moves/move-learner-list'
import { useUser } from '@/context/UserContext'
import { getMove } from '@/data/moves'
import { getMovePresentation } from '@/utilities/pokemon/move-display'

export default function TmMoveDetails({ itemName, moveId }: { itemName: string; moveId: string }) {
  const { gameData } = useUser()
  const pokedex = gameData?.pokedex
  const pokedexByForm = useMemo(
    () => Object.fromEntries((pokedex || []).map(({ formId, seen, caught }) => [String(formId), { seen, caught }])),
    [pokedex],
  )
  const move = getMove(moveId)
  const presentation = useMemo(
    () => move && getMovePresentation(move, {
      source: { kind: itemName.startsWith('HM') ? 'hm' : 'tm', label: itemName },
    }),
    [itemName, move],
  )

  if (!move || !presentation) return null

  return (
    <MoveFieldNote presentation={presentation}>
      <MoveLearnerList move={move} progressByForm={pokedexByForm} />
    </MoveFieldNote>
  )
}
