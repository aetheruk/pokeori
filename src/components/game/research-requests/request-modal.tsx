'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { acceptResearchRequest, loadResearchRequests, turnInResearchRequest } from '@/app/(frontend)/game/research-requests/actions'
import { RewardSummaryDisplay } from '@/components/game/reward-summary'
import type { ResearchRequestBoard } from '@/data/research-requests'
import type { RewardSummary } from '@/utilities/rewards/reward-logic'
import { ResearchRequestPanel } from './request-panel'

export function ResearchRequestModal({ onClose, onClaimed, renderHabitats }: {
  onClose: () => void
  onClaimed: () => void
  renderHabitats: (formId: string) => ReactNode
}) {
  const [board, setBoard] = useState<ResearchRequestBoard | null>(null)
  const [summary, setSummary] = useState<RewardSummary | null>(null)
  const [error, setError] = useState<string>()
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)
  useEffect(() => {
    let ignore = false
    void loadResearchRequests().then((result) => {
      if (ignore) return
      if (result.ok) setBoard(result.board)
      else setError(result.error)
    }).catch(() => { if (!ignore) setError('The lab’s notes couldn’t be loaded. Try opening the board again.') })
    return () => { ignore = true }
  }, [])

  async function mutate(id: string, turnIn: boolean) {
    if (inFlight.current) return
    inFlight.current = true
    setPending(true)
    setError(undefined)
    try {
      if (turnIn) {
        const result = await turnInResearchRequest(id)
        if (!result.ok) return setError(result.error)
        setBoard(null)
        setSummary(result.summary)
        onClaimed()
      } else {
        const result = await acceptResearchRequest(id)
        if (result.ok) setBoard(result.board)
        else setError(result.error)
      }
    } catch {
      setError('Your request couldn’t be updated. Please try again.')
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  return <ResearchRequestPanel board={board} onClose={onClose} pending={pending} error={error} renderHabitats={renderHabitats}
    onAccept={(id) => { void mutate(id, false) }}
    onTurnIn={(id) => { void mutate(id, true) }}
    result={summary && <RewardSummaryDisplay summary={summary} />}
  />
}
