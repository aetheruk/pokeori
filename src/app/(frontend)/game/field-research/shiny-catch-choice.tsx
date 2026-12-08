'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { openFieldResearchSnapCatch } from '@/app/(frontend)/game/field-research/actions'
import { useGridActivityReturn } from '@/components/game/shared/GridActivityReturnContext'
import { Button } from '@/components/ui/button'

export function FieldResearchShinyCatchChoice({
  activityId, startedAt, pokemonName, onRefresh,
}: {
  activityId: string
  startedAt: number
  pokemonName: string
  onRefresh: () => void
}) {
  const router = useRouter()
  const gridActivityReturn = useGridActivityReturn()
  const [openingCatch, setOpeningCatch] = useState(false)
  const [catchError, setCatchError] = useState<string>()

  return (
    <div role="dialog" aria-modal="true" aria-label="Shiny sighting" className="fixed inset-0 z-50 grid place-items-center bg-game-charcoal/60 p-4">
      <div className="w-full max-w-sm space-y-3 rounded-xl border border-game-border bg-game-surface p-5 text-game-ink">
        <h2 className="text-lg font-bold">Shiny {pokemonName}</h2>
        <p>It’s still nearby. Want to try catching it?</p>
        {catchError && <p role="alert" className="text-game-danger">{catchError}</p>}
        <Button className="w-full" disabled={openingCatch} onClick={async () => {
          setOpeningCatch(true)
          setCatchError(undefined)
          try {
            const opened = await openFieldResearchSnapCatch(activityId, startedAt)
            if (opened.success) {
              onRefresh()
              router.push('/game/locations/encounter')
            } else {
              setCatchError(opened.error)
            }
          } catch {
            setCatchError('Couldn’t open the encounter. Try again.')
          } finally {
            setOpeningCatch(false)
          }
        }}>Try to catch it</Button>
        <Button className="w-full" variant="outline" disabled={openingCatch} onClick={() => {
          onRefresh()
          if (gridActivityReturn) gridActivityReturn.returnFromActivity(true)
          else router.push('/game/explore')
        }}>Leave</Button>
      </div>
    </div>
  )
}
