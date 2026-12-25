'use client'

import { useMemo, useState } from 'react'
import { SWRConfig } from 'swr'
import { MagnemiteCircuitGame } from '@/app/(frontend)/game/research/encounter/magnemite-circuit'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { testMagnemiteCircuitEntries } from '@/data/games/magnemite-circuit/entries/test'
import { verifyCircuitProof } from '@/utilities/research/puzzle-verification'
import type { RequirementData } from '@/utilities/requirements'

export function CircuitFixture() {
  const encounter = testMagnemiteCircuitEntries[0]
  const [result, setResult] = useState('')
  const actions = useMemo(() => ({
    start: async () => ({ success: true, expiry: Date.now() + encounter.settings.timeLimit! * 1000 }),
    complete: async (_id: string, success: boolean, _score?: number, _losses?: number,
      _rewards?: Record<string, number>, _objects?: string[], _drawing?: string, proof?: unknown) => {
      const verified = verifyCircuitProof(encounter.settings, proof)
      setResult(success ? (verified ? 'Verified win' : 'Invalid win') : 'Loss recorded')
      return { success: !success || verified, summary: {} }
    },
  }), [encounter])
  return <SWRConfig value={{ isPaused: () => true }}>
    <UserProvider initialGameData={{ user: { id: 'ui-test', trainerName: 'Test trainer' }, inventory: [], pokemon: [] } as unknown as RequirementData}>
      <AudioProvider>
        <div className="fixed inset-0 z-40">
          <MagnemiteCircuitGame encounter={encounter} actions={actions} />
          <output aria-label="Circuit result" className="sr-only">{result}</output>
        </div>
      </AudioProvider>
    </UserProvider>
  </SWRConfig>
}
