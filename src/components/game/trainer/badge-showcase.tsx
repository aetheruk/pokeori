'use client'

import { Award } from 'lucide-react'
import Image from 'next/image'
import { useMemo } from 'react'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel'
import { ItemSprite } from '@/components/ui/item-sprite'
import { useUser } from '@/context/UserContext'
import { badgeItems } from '@/data/items/entries/badges'
import { cn } from '@/lib/utils'

const REGION_ORDER = [
  'kanto',
  'johto',
  'hoenn',
  'sinnoh',
  'unova',
  'kalos',
  'galar',
  'sv',
  'orange',
]

const REGION_NAMES: Record<string, string> = {
  kanto: 'Kanto',
  johto: 'Johto',
  hoenn: 'Hoenn',
  sinnoh: 'Sinnoh',
  unova: 'Unova',
  kalos: 'Kalos',
  galar: 'Galar',
  sv: 'Paldea',
  orange: 'Orange Islands',
}

const REGION_BACKGROUNDS: Record<string, string> = {
  kanto: '/backgrounds/kanto.avif',
  johto: '/backgrounds/johto.avif',
  hoenn: '/backgrounds/hoenn.avif',
  sinnoh: '/backgrounds/sinnoh.avif',
  unova: '/backgrounds/unova.avif',
  kalos: '/backgrounds/kalos.avif',
  galar: '/backgrounds/galar.avif',
  sv: '/backgrounds/paldea.avif',
  orange: '/backgrounds/orange.avif',
}

export function BadgeShowcase() {
  const { gameData } = useUser()
  const inventory = useMemo(
    () =>
      Object.fromEntries(
        (gameData?.inventory || []).map((item) => [item.itemId, item.quantity]),
      ),
    [gameData?.inventory],
  )

  return <BadgeShowcaseContent inventory={inventory} />
}

export function BadgeShowcaseContent({
  inventory,
}: {
  inventory: Readonly<Record<string, number>>
}) {
  const hasBadge = (badgeId: string) => (inventory[badgeId] ?? 0) > 0

  const badgeGroups = useMemo(() => {
    // Get ALL badges from items
    const allBadges = badgeItems

    // Group by region
    const groups: Record<string, typeof badgeItems> = {}

    allBadges.forEach((badge) => {
      const parts = badge.id.split('-')
      if (parts.length >= 2) {
        const region = parts[1]
        if (!groups[region]) groups[region] = []
        groups[region].push(badge)
      }
    })

    return Object.entries(groups)
      .map(([region, badges]) => ({
        region,
        badges: badges.sort((a, b) => {
          return (
            badgeItems.findIndex((item) => item.id === a.id) -
            badgeItems.findIndex((item) => item.id === b.id)
          )
        }),
      }))
      .filter(
        ({ region, badges }) =>
          (inventory[`${region}-badge-case`] ?? 0) > 0 ||
          badges.some(({ id }) => (inventory[id] ?? 0) > 0),
      )
      .sort((a, b) => {
        const idxA = REGION_ORDER.indexOf(a.region)
        const idxB = REGION_ORDER.indexOf(b.region)
        if (idxA !== -1 && idxB !== -1) return idxA - idxB
        if (idxA !== -1) return -1
        if (idxB !== -1) return 1
        return a.region.localeCompare(b.region)
      })
  }, [inventory])

  if (badgeGroups.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-game-border bg-game-surface px-4 py-7 text-center">
        <Award className="mx-auto h-7 w-7 text-game-muted" aria-hidden="true" />
        <p className="mt-2 text-sm font-semibold text-game-ink">
          No badge case yet
        </p>
        <p className="mt-1 text-xs text-game-muted">
          Your regional badges will be recorded here once you receive a badge
          case.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Carousel
        opts={{
          align: 'center',
          loop: false,
        }}
        className="w-full"
        aria-label="Regional Gym Badges"
      >
        <CarouselContent className="-ml-4">
          {badgeGroups.map((group) => {
            const ownedCount = group.badges.filter((b) => hasBadge(b.id)).length
            const isComplete = ownedCount === group.badges.length

            return (
              <CarouselItem key={group.region} className="basis-full pl-4">
                <div className="relative overflow-hidden rounded-md border border-game-border bg-game-surface p-5 md:p-6">
                  <Image
                    src={
                      REGION_BACKGROUNDS[group.region] ||
                      '/backgrounds/kanto.avif'
                    }
                    alt=""
                    fill
                    sizes="(max-width: 768px) 100vw, 720px"
                    className="object-cover opacity-55"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-[linear-gradient(to_left,rgba(23,39,51,0.88),rgba(23,39,51,0.62)_58%,rgba(23,39,51,0.16)),linear-gradient(to_bottom,rgba(23,39,51,0.2),rgba(23,39,51,0.45)_70%,rgba(23,39,51,0.65))]"
                  />
                  {/* Card Header */}
                  <div className="relative z-10 mb-8 flex items-end justify-between border-b border-game-border pb-4">
                    <div className="flex flex-col">
                      <span className="mb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-white/80">
                        Region Collection
                      </span>
                      <h3 className="font-display text-2xl font-bold text-white">
                        {REGION_NAMES[group.region] || group.region}
                      </h3>
                    </div>

                    <div className="flex flex-col items-end">
                      <div
                        className={cn(
                          'flex items-center gap-2 px-3 py-1 rounded-full border text-[10px] font-black tracking-widest',
                          isComplete
                            ? 'border-white/45 bg-white/10 text-white'
                            : 'border-white/35 bg-black/15 text-white/85',
                        )}
                      >
                        <Award className="h-3 w-3" />
                        {ownedCount} / {group.badges.length}
                      </div>
                    </div>
                  </div>

                  {/* Badge Grid */}
                  <div className="grid grid-cols-4 md:grid-cols-8 gap-4 md:gap-6 relative z-10">
                    {group.badges.map((badge) => {
                      const owned = hasBadge(badge.id)
                      return (
                        <div
                          key={badge.id}
                          className="group/badge relative flex flex-col items-center"
                        >
                          <div
                            className={cn(
                              'relative flex h-14 w-14 items-center justify-center transition-transform md:h-16 md:w-16',
                              owned
                                ? 'group-hover/badge:scale-105'
                                : 'opacity-45 grayscale group-hover/badge:opacity-65',
                            )}
                          >
                            <ItemSprite
                              itemId={badge.id}
                              alt={badge.name}
                              width={48}
                              height={48}
                              className={cn(
                                'relative z-10 h-10 w-10 object-contain transition-opacity md:h-12 md:w-12',
                                owned
                                  ? 'drop-shadow-sm'
                                  : 'brightness-0 opacity-20',
                              )}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </CarouselItem>
            )
          })}
        </CarouselContent>
        {badgeGroups.length > 1 && (
          <div className="mt-3 flex justify-center gap-3">
            <CarouselPrevious
              className="static translate-y-0"
              aria-label="Previous badge region"
            />
            <CarouselNext
              className="static translate-y-0"
              aria-label="Next badge region"
            />
          </div>
        )}
      </Carousel>
    </div>
  )
}
