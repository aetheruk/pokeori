'use client'

import Image from 'next/image'
import { getPokemonForm, getPokemonImageUrl } from '@/utilities/pokemon/pokedex'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { openFieldResearchSnapCatch } from '@/app/(frontend)/game/field-research/actions'
import { useGridActivityReturn } from '@/components/game/shared/GridActivityReturnContext'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'

export function FieldResearchShinyCatchChoice({
  activityId, startedAt, formId, onRefresh,
}: {
  activityId: string
  startedAt: number
  formId: string
  onRefresh: () => void
}) {
  const router = useRouter()
  const pokemonName = getPokemonForm(formId)?.name ?? 'Pokémon'
  const gridActivityReturn = useGridActivityReturn()
  const [openingCatch, setOpeningCatch] = useState(false)
  const [catchError, setCatchError] = useState<string>()

  return (
    <Dialog open>
      <DialogContent showCloseButton={false} aria-describedby={undefined}
        className="gap-3 bg-game-surface sm:max-w-sm"
        onEscapeKeyDown={event => event.preventDefault()}
        onInteractOutside={event => event.preventDefault()}>
        <DialogTitle className="sr-only">Shiny {pokemonName} sighting</DialogTitle>
        <Image
          src={getPokemonImageUrl(formId, 'sprite', true)}
          alt={`Shiny ${pokemonName}`}
          width={160}
          height={160}
          unoptimized
          loading="eager"
          className="mx-auto size-40 object-contain [image-rendering:pixelated]"
        />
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
        }}>Attempt Capture</Button>
        <Button className="w-full" variant="outline" disabled={openingCatch} onClick={() => {
          onRefresh()
          if (gridActivityReturn) gridActivityReturn.returnFromActivity(true)
          else router.push('/game/explore')
        }}>Leave</Button>
      </DialogContent>
    </Dialog>
  )
}
