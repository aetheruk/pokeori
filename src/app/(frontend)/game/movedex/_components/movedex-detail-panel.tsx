'use client'

import { useMemo } from 'react'
import { MoveFieldNote } from '@/components/game/moves/move-field-note'
import { MoveLearnerList } from '@/components/game/moves/move-learner-list'
import { getMove } from '@/data/moves'
import { getMovePresentation } from '@/utilities/pokemon/move-display'

export type MoveDexDetailPanelProps = {
  moveId: string
  itemName: string
  selectedView: 'known' | 'sketchbook'
  entriesByForm: Record<string, { seen?: boolean | null; caught?: boolean | null }>
}

export function MoveDexDetailPanel({
  moveId,
  itemName,
  selectedView,
  entriesByForm,
}: MoveDexDetailPanelProps) {
  const move = useMemo(() => getMove(moveId), [moveId])
  if (!move) return null

  return (
    <>
      <MoveFieldNote
        showIdentity={false}
        presentation={getMovePresentation(move, {
          source: {
            kind: selectedView === 'sketchbook' ? 'sketch' : 'tm',
            label:
              selectedView === 'sketchbook'
                ? 'Smeargle Sketchbook'
                : itemName,
          },
        })}
      >
        {selectedView === 'sketchbook' && (
          <div className="rounded-md border border-game-ochre/30 bg-game-ochre/10 p-3">
            <h3 className="font-display text-sm font-semibold text-game-ink">
              Using this record
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-game-muted">
              Assign it from a Smeargle&apos;s move loadout; other Pokémon
              cannot learn it from this Sketchbook record.
            </p>
          </div>
        )}
      </MoveFieldNote>
      {selectedView !== 'sketchbook' && (
        <MoveLearnerList move={move} progressByForm={entriesByForm} />
      )}
    </>
  )
}
