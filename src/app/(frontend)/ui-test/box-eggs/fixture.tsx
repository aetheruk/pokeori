'use client'

import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { EggCard, EggHatchOverlay, type BoxEgg } from '../../game/pokemon/_components/box-egg'
import { BoxTileBackground } from '../../game/pokemon/_components/box-tile-background'
import { PokemonRaritySprite } from '@/components/game/shared/PokemonRaritySprite'
import { PremiumHeader } from '@/components/game/shared/PremiumHeader'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

const forest = '/backgrounds/forest.avif'
const route = '/backgrounds/grassy-route.avif'
const cave = '/backgrounds/cave.avif'
const mons = [
  ['16', forest], ['161', route], ['25', forest], ['43', route],
  ['41', cave], ['74', cave], ['183', route], ['163', forest],
  ['10', forest], ['81', cave], ['198', forest], ['35', cave],
  ['19', route], ['204', forest], ['52', route], ['194', route],
  ['177', forest], ['14', forest], ['187', route], ['46', forest],
]
const hours = 60 * 60_000

export function BoxEggFixture({ now }: { now: number }) {
  const [hatching, setHatching] = useState<BoxEgg | null>(null)
  const [hatched, setHatched] = useState<string | null>(null)
  const eggs: BoxEgg[] = [{
    id: 'new-bark',
    rarity: 'shiny',
    sourceLocation: 'New Bark Town',
    sourceBackground: '/backgrounds/pokemon-center.avif',
    foundAt: new Date(now - 13 * hours).toISOString(),
    hatchAt: new Date(now - hours).toISOString(),
  }, {
    id: 'field',
    sourceLocation: 'Viridian Forest',
    sourceBackground: forest,
    foundAt: new Date(now - 8 * hours).toISOString(),
    hatchAt: new Date(now + 4 * hours).toISOString(),
  }]

  return (
    <main className="game-paper-first game-paper-background min-h-dvh bg-game-canvas text-game-ink">
      <PremiumHeader
        title="POKEMON BOX"
        subtitle="20 / 50"
        icon={<TaskIconDisplay icon={{ type: 'item', id: 'poke-ball' }} className="size-10" />}
      />
      <div className="mx-4 mt-3 flex items-center justify-between gap-3 border-b border-game-border pb-3">
        <p className="text-xs text-game-muted">Hold a Pokemon for team options.</p>
        <Button size="sm" variant="outline"><Trash2 className="size-3.5 text-game-danger" />Release</Button>
      </div>
      <div className="grid grid-cols-4 items-end gap-2 px-8 py-8 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-[repeat(auto-fill,minmax(104px,1fr))]">
        {eggs.filter(({ id }) => id !== hatched && id !== hatching?.id).map((egg) => (
          <EggCard key={egg.id} egg={egg} hatchingEggId={null} onHatch={setHatching} />
        ))}
        {mons.map(([id, path]) => (
          <Card key={id} className="relative aspect-square overflow-hidden border-game-card-border bg-game-surface-raised p-2">
            <BoxTileBackground path={path} />
            <PokemonRaritySprite formId={id} alt="" view="front" className="size-full" imageClassName="object-contain" sizes="72px" />
          </Card>
        ))}
      </div>
      {hatching && (
        <EggHatchOverlay rarity={hatching.rarity} onComplete={() => {
          setHatched(hatching.id)
          setHatching(null)
        }} />
      )}
      {hatched && <p className="sr-only" role="status">Egg hatched.</p>}
    </main>
  )
}
