import { GameDomainGate } from '@/components/game/shared/GameDomainGate'
import { normalizeCarddexFilters } from '@/utilities/tcg/carddex-view'
import TcgExplorerClient from './tcg-client'

export default async function TcgExplorerPage({
  searchParams,
}: {
  searchParams: Promise<{
    series?: string | string[]
    set?: string | string[]
    q?: string | string[]
    ownership?: string | string[]
    supertype?: string | string[]
    type?: string | string[]
    rarity?: string | string[]
    sort?: string | string[]
  }>
}) {
  const requestedView = await searchParams
  const requestedSeries = Array.isArray(requestedView.series)
    ? requestedView.series[0]
    : requestedView.series
  const requestedSetId = Array.isArray(requestedView.set)
    ? requestedView.set[0]
    : requestedView.set
  const initialFilters = normalizeCarddexFilters({
    query: requestedView.q,
    ownership: requestedView.ownership,
    supertype: requestedView.supertype,
    type: requestedView.type,
    rarity: requestedView.rarity,
    sort: requestedView.sort,
  })

  return (
    <GameDomainGate scope="tcg" skeleton="dex">
      <TcgExplorerClient
        requestedSeries={requestedSeries}
        requestedSetId={requestedSetId}
        initialFilters={initialFilters}
      />
    </GameDomainGate>
  )
}
