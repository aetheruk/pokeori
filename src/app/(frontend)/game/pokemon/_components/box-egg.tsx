'use client'

import { Timer } from 'lucide-react'
import { type CSSProperties, useEffect, useEffectEvent, useState } from 'react'
import { PokemonRarityEggSprite } from '@/components/game/shared/PokemonRarityEggSprite'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { useCountdown } from '@/hooks/useCountdown'
import { cn } from '@/lib/utils'
import { BoxTileBackground } from './box-tile-background'

export type BoxEgg = {
  id: string
  foundAt: string
  hatchAt: string
  rarity?: string | null
  sourceLocation?: string | null
  sourceBackground?: string | null
}

export function EggCard({
  egg,
  hatchingEggId,
  onHatch,
}: {
  egg: BoxEgg
  hatchingEggId: string | null
  onHatch: (egg: BoxEgg) => void | Promise<void>
}) {
  const { formatted: timeLeft, timeLeft: timeLeftMs } = useCountdown(egg.hatchAt)
  const hatchAtMs = new Date(egg.hatchAt).getTime()
  const ready = hatchAtMs <= Date.now()
  const totalDuration = Math.max(1, hatchAtMs - new Date(egg.foundAt).getTime())
  const progress = 1 - Math.min(1, Math.max(0, timeLeftMs, hatchAtMs - Date.now()) / totalDuration)
  const wobbleStyle = {
    '--egg-wobble-angle': `${1.5 + progress * 5}deg`,
    '--egg-wobble-shift': `${1 + progress * 4}px`,
    '--egg-wobble-duration': `${Math.max(0.42, 1.35 - progress * 0.85)}s`,
  } as CSSProperties

  return (
    <Dialog>
      <div className="group relative w-full text-center">
        <p className="mb-1 text-[10px] leading-3 font-bold text-game-ink sm:text-xs">Mystery Egg</p>
        <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-game-card-border bg-game-surface-raised shadow-[0_8px_24px_rgb(75_62_39_/_0.08)] transition-colors group-hover:border-game-moss/45">
          <BoxTileBackground path={egg.sourceBackground} />
          <div className="absolute inset-0 grid place-items-center p-2">
            <PokemonRarityEggSprite rarity={egg.rarity} alt="" className="size-full" sizes="(max-width: 768px) 16vw, 120px" />
          </div>
        </div>
        <DialogTrigger
          type="button"
          aria-label="Mystery Egg"
          className="game-focus-ring absolute inset-0 z-10 w-full cursor-pointer rounded-xl"
        />
      </div>
      <DialogContent className="w-[calc(100%_-_2rem)] max-w-[340px] gap-4 p-5 sm:max-w-[340px]">
        <DialogTitle className="px-8 text-center text-xl font-black">Mystery Egg</DialogTitle>
        <DialogDescription className="sr-only">
          {egg.sourceLocation ? `An unhatched Pokémon Egg from ${egg.sourceLocation}.` : 'An unhatched Pokémon Egg.'}
        </DialogDescription>
        <div className="relative mx-auto aspect-square w-full max-w-[240px] overflow-hidden rounded-xl border border-game-card-border bg-game-surface-raised">
          <BoxTileBackground path={egg.sourceBackground} sizes="240px" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={cn('size-2/3', !ready && 'pokeori-egg-wobble')} style={wobbleStyle}>
              <PokemonRarityEggSprite rarity={egg.rarity} alt="" className="size-full" sizes="160px" />
            </div>
          </div>
          {!ready && (
            <div className="absolute inset-x-0 bottom-3 flex justify-center">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#172733] px-2.5 py-1 text-xs text-white shadow-sm" role="timer" aria-label="Time until the egg is ready to hatch">
                <Timer className="size-3.5" aria-hidden="true" />
                <span className="font-mono tabular-nums">{timeLeft}</span>
              </div>
            </div>
          )}
        </div>
        {ready && (
          <Button
            className="min-h-11 w-full bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
            disabled={hatchingEggId === egg.id}
            onClick={() => onHatch(egg)}
          >
            {hatchingEggId === egg.id ? 'Preparing hatch…' : 'Hatch · 50 Crystals'}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  )
}

const hatchCaptions = {
  warm: 'Something is stirring…',
  cracking: 'It’s going to hatch!',
  flash: 'Oh?',
  reveal: 'A new friend is emerging…',
}

export function EggHatchOverlay({ rarity, onComplete }: {
  rarity?: string | null
  onComplete: () => void
}) {
  const [phase, setPhase] = useState<keyof typeof hatchCaptions>('warm')
  const complete = useEffectEvent(onComplete)
  useEffect(() => {
    const cracking = setTimeout(() => setPhase('cracking'), 900)
    const flash = setTimeout(() => setPhase('flash'), 2050)
    const reveal = setTimeout(() => setPhase('reveal'), 2390)
    const done = setTimeout(() => complete(), 3020)
    return () => {
      clearTimeout(cracking)
      clearTimeout(flash)
      clearTimeout(reveal)
      clearTimeout(done)
    }
  }, [])
  return (
    <Dialog open>
      <DialogContent
        showCloseButton={false}
        showOverlay={false}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        className="!fixed !inset-0 z-[100] m-0 flex !h-[100dvh] !min-h-[100dvh] !w-screen !max-w-none !translate-x-0 !translate-y-0 items-center justify-center overflow-hidden rounded-none border-none p-0"
      >
        <DialogTitle className="sr-only">An Egg is hatching</DialogTitle>
        <DialogDescription className="sr-only">The egg is about to open.</DialogDescription>
        <div className="absolute inset-0 bg-[#172733] bg-[radial-gradient(ellipse_at_50%_44%,#3c6366_0%,#213d49_39%,transparent_76%)]" aria-hidden="true" />
        <div className="relative z-10 flex w-full flex-col items-center gap-6 px-4">
          <div className="relative grid aspect-square w-[min(68vw,38dvh,272px)] place-items-center">
            <div className="absolute inset-[8%] rounded-full border border-white/10" aria-hidden="true" />
            <div className={cn(
              'relative z-10 size-full transition-[transform,opacity] duration-300 motion-reduce:transition-none',
              phase === 'cracking' && 'motion-safe:scale-105',
              phase === 'flash' && 'opacity-0',
              phase === 'reveal' && 'motion-safe:scale-110',
            )}>
              <div
                className={cn('size-full', phase === 'warm' && 'pokeori-egg-wobble', phase === 'cracking' && 'pokeori-egg-hatch-wobble')}
                style={{ '--egg-wobble-angle': '2deg', '--egg-wobble-shift': '2px', '--egg-wobble-duration': '1.1s' } as CSSProperties}
              >
                <PokemonRarityEggSprite rarity={rarity} alt="" className="size-full" sizes="272px" />
              </div>
            </div>
          </div>
          <p className="relative z-30 rounded-full border border-white/25 bg-[#172733] px-4 py-2 text-center text-base font-bold leading-snug text-[#f9f9f9] shadow-lg sm:text-lg" role="status">
            {hatchCaptions[phase]}
          </p>
        </div>
        <div
          className={cn(
            'pointer-events-none absolute inset-0 z-[5] bg-[#fffaf0] opacity-0 transition-opacity duration-300 motion-reduce:hidden',
            phase === 'flash' && 'opacity-100',
          )}
          aria-hidden="true"
        />
      </DialogContent>
    </Dialog>
  )
}
