'use client'

import { useMenuScroll } from '@/hooks/use-menu-session'
import { Loader2, ShieldAlert, Users } from 'lucide-react'
import { useState } from 'react'
import { searchTrainers } from '@/app/(frontend)/game/trainer/actions'
import { GamePanelState } from '@/components/game/shared/GamePanelState'
import { PremiumSearch } from '@/components/game/shared/PremiumSearch'
import { Button } from '@/components/ui/button'
import { SectionDivider } from '@/components/ui/section-divider'
import { TrainerModal } from './trainer-modal'
import { TrainerRow } from './trainer-row'
import type { PublicTrainerSummary } from './types'

export function TrainerSearch() {
  const menuScroll = useMenuScroll('trainer/trainer-search')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PublicTrainerSummary[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [selectedTrainer, setSelectedTrainer] =
    useState<PublicTrainerSummary | null>(null)

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    const normalizedQuery = query.trim()
    if (normalizedQuery.length < 3) return

    setIsLoading(true)
    setError(null)
    setResults([])

    try {
      const result = await searchTrainers(normalizedQuery)
      if (result.success && result.data) {
        setResults(result.data)
        if (result.data.length === 0) {
          setError('No trainers found.')
        }
      } else {
        setError(result.error || 'Search failed')
      }
    } catch {
      setError('An error occurred during search sync.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="game-paper-first game-paper-background flex h-full flex-col overflow-hidden bg-game-canvas text-game-ink">
      <div
        ref={menuScroll}
        className="relative z-10 mx-auto min-h-0 w-full max-w-3xl flex-1 space-y-6 overflow-y-auto px-4 py-5 md:px-6"
      >
        <div className="space-y-3">
          <form onSubmit={handleSearch} className="relative">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <PremiumSearch
                  type="text"
                  placeholder="Trainer name"
                  aria-label="Trainer name"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  showClear={Boolean(query)}
                  onClear={() => {
                    setQuery('')
                    setError(null)
                    setResults([])
                  }}
                />
              </div>
              <Button
                type="submit"
                disabled={isLoading || query.trim().length < 3}
                aria-busy={isLoading}
                className="h-11 shrink-0 px-5"
              >
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  'Search'
                )}
              </Button>
            </div>
            <p className="mt-2 px-1 text-xs text-game-muted">
              Enter at least three characters from a trainer name.
            </p>
          </form>
        </div>

        {error && (
          <GamePanelState
            variant={error === 'No trainers found.' ? 'empty' : 'error'}
            description={error}
            icon={
              error === 'No trainers found.' ? (
                <Users className="size-6" aria-hidden="true" />
              ) : (
                <ShieldAlert className="size-6" aria-hidden="true" />
              )
            }
          />
        )}

        {results.length > 0 && (
          <div className="space-y-4">
            <SectionDivider variant="chip">Search Results</SectionDivider>
            <div className="grid gap-3">
              {results.map((trainer) => (
                <TrainerRow
                  key={trainer.id}
                  trainer={trainer}
                  onSelect={() => setSelectedTrainer(trainer)}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <TrainerModal
        trainer={selectedTrainer}
        open={!!selectedTrainer}
        onOpenChange={(open) => !open && setSelectedTrainer(null)}
      />
    </div>
  )
}
