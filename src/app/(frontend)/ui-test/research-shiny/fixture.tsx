'use client'

import { useState } from 'react'
import { SWRConfig } from 'swr'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { ResearchCompareGame } from '@/app/(frontend)/game/research/encounter/research-compare'
import { CryRecognitionGame } from '@/app/(frontend)/game/research/encounter/cry-recognition'
import { PokemonSnapGame } from '@/app/(frontend)/game/research/encounter/pokemon-snap'
import { FieldInvestigationGame } from '@/app/(frontend)/game/research/encounter/field-investigation'
import { fieldObservationGames } from '@/data/games/field-observation'
import { applyFieldResearchCompareShiny, createFieldResearchCompareRound } from '@/utilities/research/field-research-compare'
import { createFieldResearchCryRound, createFieldResearchSnapRound, FIELD_RESEARCH_SNAP_WINDOW_MS } from '@/utilities/research/field-research-snap'
import { createInvestigationRound, getInvestigationSettings } from '@/utilities/research/field-investigation'
import type { RequirementData } from '@/utilities/requirements'

export function ResearchShinyFixture({ mode, shiny }: { mode: string; shiny: boolean }) {
  const [startTime] = useState(() => Date.now())
  const target = { speciesId: 41, formId: '41', shiny }
  const pool = [target, { speciesId: 80, formId: '80' }, { speciesId: 195, formId: '195' }]
  const source = { ...fieldObservationGames.find(game => game.id === 'slowpoke-well-b2f-field-observation')!, gameType: 'field-observation' as const }
  const encounter = { ...source, settings: { timeLimit: 30, death: true, winRate: 1 } }
  const state = { startTime, expiry: startTime + 30000, wins: 0, history: [], timeLeft: 30, currentPokemonId: 41, encounter }
  const compare = applyFieldResearchCompareShiny(createFieldResearchCompareRound(target, pool, () => 0.5)!, target)
  const cry = createFieldResearchCryRound(target, [41, 80, 195], () => 0.5)
  const snap = createFieldResearchSnapRound(target, [41, 80, 195], () => 0)
  const investigation = mode === 'perf'
    ? createInvestigationRound(target, [...pool.map(entry => ({ ...entry, weight: 1 })), { speciesId: 42, formId: '42', weight: 1 }], getInvestigationSettings(3, { loops: 15, hazards: 3, timeLimit: 45 }), 0)
    : createInvestigationRound(target, [], getInvestigationSettings(1, { loops: 1, hazards: 0, movementSpeed: 35, timeLimit: 30 }), 0)
  return <SWRConfig value={{ isPaused: () => true }}>
    <UserProvider initialGameData={{ user: { id: 'ui-test', trainerName: 'Trainer' }, inventory: [], pokemon: [] } as unknown as RequirementData}>
      <AudioProvider>
        <div className="fixed inset-0 z-40">
          {mode === 'cry' ? <CryRecognitionGame fieldResearch encounter={{ ...encounter, settings: { ...encounter.settings, pokemonPool: cry.optionIds } }} initialState={{ ...state, roundData: cry }} /> :
          mode === 'snap' ? <PokemonSnapGame fieldResearch targetFormId={snap.targetFormId} encounter={{ ...encounter, settings: { ...encounter.settings, target: 41, pokemonPool: snap.decoyIds, successThreshold: FIELD_RESEARCH_SNAP_WINDOW_MS } }} initialState={{ ...state, roundData: snap }} /> :
          (mode === 'investigation' || mode === 'perf') ? <FieldInvestigationGame encounter={encounter} startTime={startTime} round={investigation} /> :
          <ResearchCompareGame fieldResearch encounter={encounter} initialState={{ ...state, roundData: compare }} />}
        </div>
      </AudioProvider>
    </UserProvider>
  </SWRConfig>
}
