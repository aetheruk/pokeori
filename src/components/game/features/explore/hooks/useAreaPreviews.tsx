import { useMemo } from 'react'
import useSWR from 'swr'
import { loadPreviews, previewAreas, restorePreview } from '../area-previews'
import type { ExploreItem } from '../types'

export function useAreaPreviews(items: ExploreItem[], enabled: boolean) {
  const areas = useMemo(() => enabled ? previewAreas(items) : [], [items, enabled])
  const { data, error, mutate } = useSWR(
    areas.length ? ['explore-previews', areas] as const : null,
    ([, names]) => loadPreviews(names),
    { revalidateOnFocus: false, revalidateIfStale: false, keepPreviousData: false },
  )
  const cards = useMemo(() => {
    if (!enabled || !areas.length) return items
    return data ? items.map(item => restorePreview(item, data)) : []
  }, [areas, data, enabled, items])
  return {
    cards,
    ready: enabled && (!areas.length || Boolean(data)),
    error,
    retry: () => { void mutate().catch(() => {}) },
  }
}

export function PreviewStatus({ previews }: { previews: ReturnType<typeof useAreaPreviews> }) {
  return (
    <div role="status" className="flex min-h-24 items-center justify-center gap-3 text-sm text-game-muted">
      {previews.error ? (
        <>
          Couldn’t load activities.
          <button type="button" className="min-h-11 px-3 font-bold text-game-ink underline" onClick={previews.retry}>
            Retry
          </button>
        </>
      ) : 'Loading activities…'}
    </div>
  )
}
