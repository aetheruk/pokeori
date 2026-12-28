'use client'

import { useState } from 'react'
import { SWRConfig } from 'swr'
import { FieldGatherGame } from '@/app/(frontend)/game/research/encounter/field-gather'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { fieldObservationGames } from '@/data/games/field-observation'
import type { GatherRound } from '@/utilities/research/field-gather'
import type { RequirementData } from '@/utilities/requirements'

const encounter = { ...fieldObservationGames.find(game => game.id === 'slowpoke-well-b2f-field-observation')!, gameType: 'field-observation' as const, settings: { timeLimit: 30, death: true, winRate: 1 } }
const round: GatherRound = {
  gameType: 'field-gather',
  objects: [
    { id: 'rope', kind: 'item', x: 500, arrivalMs: 6000, drop: {
      id: 'rope', kind: 'item', itemId: 'escape-rope', label: 'Escape Rope',
      x: 14, y: 20, startMs: 1000, durationMs: 1700,
    } },
    { id: 'zubat', kind: 'pokemon', formId: '41', x: 500, arrivalMs: 11000 },
  ],
}

export function FieldGatherFixture() {
  const [startTime] = useState(() => Date.now())
  return <SWRConfig value={{ isPaused: () => true }}>
    <UserProvider initialGameData={{ user: { id: 'ui-test', trainerName: 'Trainer' }, inventory: [], pokemon: [] } as unknown as RequirementData}>
      <AudioProvider>
        <div id="game-content" className="fixed inset-0 z-40">
          <FieldGatherGame encounter={encounter} round={round} startTime={startTime} />
        </div>
      </AudioProvider>
    </UserProvider>
  </SWRConfig>
}
