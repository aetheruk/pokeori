'use client'

import { Timer, X } from 'lucide-react'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { type CSSProperties, useEffect, useEffectEvent, useState } from 'react'
import { PokemonRarityEggSprite } from '@/components/game/shared/PokemonRarityEggSprite'
import { PokemonRaritySprite } from '@/components/game/shared/PokemonRaritySprite'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { useCountdown } from '@/hooks/useCountdown'
import { cn } from '@/lib/utils'
import { BoxTileBackground } from './box-tile-background'
import { EvolutionBackdrop } from './evolution-backdrop'

export type BoxEgg = {
  id: string
  foundAt: string
  hatchAt: string
  rarity?: string | null
  sourceLocation?: string | null
  sourceBackground?: string | null
}

const eggDialogPill =
  'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border border-[#172733]/15 bg-[#faf9f4] px-3.5 text-xs text-[#172733] shadow-md'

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
      <div className="group relative w-full">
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
      <DialogContent
        showCloseButton={false}
        className="aspect-square w-[min(calc(100%_-_2rem),calc(100dvh_-_2rem),340px)] max-w-none gap-0 overflow-hidden rounded-2xl border-white/25 !p-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">Mystery Egg</DialogTitle>
        <DialogDescription className="sr-only">
          {egg.sourceLocation ? `An unhatched Pokémon Egg from ${egg.sourceLocation}.` : 'An unhatched Pokémon Egg.'}
        </DialogDescription>
        <BoxTileBackground path={egg.sourceBackground} sizes="340px" />
        <div className="absolute inset-0 grid place-items-center">
          <div className={cn('size-[58%]', !ready && 'pokeori-egg-wobble')} style={wobbleStyle}>
            <PokemonRarityEggSprite rarity={egg.rarity} alt="" className="size-full" sizes="198px" />
          </div>
        </div>
        <DialogClose
          aria-label="Close"
          className="game-focus-ring group/close absolute right-1 top-1 grid size-11 cursor-pointer place-items-center rounded-full"
        >
          <span className="grid size-8 place-items-center rounded-full border border-[#172733]/15 bg-[#faf9f4] text-[#172733] shadow-md group-hover/close:bg-[#edece5]">
            <X className="size-4" aria-hidden="true" />
          </span>
        </DialogClose>
        <div className="absolute inset-x-0 bottom-3 flex h-11 items-center justify-center">
          {ready ? (
            <button
              type="button"
              aria-label={hatchingEggId === egg.id ? 'Preparing hatch…' : 'Hatch · 50 Crystals'}
              className="game-focus-ring group/hatch grid min-h-11 cursor-pointer place-items-center rounded-full disabled:cursor-wait disabled:opacity-75"
              disabled={hatchingEggId === egg.id}
              onClick={() => onHatch(egg)}
            >
              <span className={cn(eggDialogPill, 'font-bold group-hover/hatch:bg-[#edece5]')}>
                {hatchingEggId === egg.id ? 'Preparing hatch…' : (
                  <>
                    <span>Hatch</span>
                    <span className="text-[#172733]/45" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <CurrencySprite currencyId="crystals" width={20} height={20} className="shrink-0" />
                      50
                    </span>
                  </>
                )}
              </span>
            </button>
          ) : (
            <div className={eggDialogPill} role="timer" aria-label="Time until the egg is ready to hatch">
              <Timer className="size-3.5" aria-hidden="true" />
              <span className="font-mono tabular-nums">{timeLeft}</span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

type HatchPhase = 'warm' | 'cracking' | 'flash' | 'reveal'

export function EggHatchOverlay({ rarity, reveal, onComplete }: {
  rarity?: string | null
  reveal?: { formId: string; name: string; rarity: string }
  onComplete: () => void
}) {
  const [phase, setPhase] = useState<HatchPhase>('warm')
  const complete = useEffectEvent(onComplete)
  const finishAt = reveal ? 4250 : 3020
  useEffect(() => {
    const cracking = setTimeout(() => setPhase('cracking'), 900)
    const flash = setTimeout(() => setPhase('flash'), 2050)
    const reveal = setTimeout(() => setPhase('reveal'), 2390)
    const done = setTimeout(() => complete(), finishAt)
    return () => {
      clearTimeout(cracking)
      clearTimeout(flash)
      clearTimeout(reveal)
      clearTimeout(done)
    }
  }, [finishAt])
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
        <EvolutionBackdrop />
        <div className="relative z-10 flex w-full flex-col items-center gap-6 px-4">
          <div className="relative grid aspect-square w-[min(68vw,38dvh,272px)] place-items-center">
            <div className="absolute inset-[8%] rounded-full border border-white/10" aria-hidden="true" />
            {reveal && (
              <div
                className={cn(
                  'absolute inset-0 z-10 transition-[opacity,transform] duration-500 motion-reduce:transition-none',
                  phase === 'reveal' ? 'opacity-100 motion-safe:scale-110' : 'opacity-0',
                )}
                aria-hidden={phase !== 'reveal'}
              >
                <PokemonRaritySprite
                  formId={reveal.formId}
                  view="home"
                  rarity={reveal.rarity}
                  alt={reveal.name}
                  className="size-full"
                  sizes="272px"
                />
              </div>
            )}
            {reveal && (phase === 'warm' || phase === 'cracking') && (
              <div
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute inset-[18%] rounded-full bg-violet-500/25 blur-3xl motion-safe:animate-pulse',
                  phase === 'cracking' && '[animation-duration:550ms]',
                )}
              />
            )}
            <div className={cn(
              'relative z-10 size-full transition-[transform,opacity] duration-300 motion-reduce:transition-none',
              phase === 'cracking' && 'motion-safe:scale-105',
              (phase === 'flash' || (reveal && phase === 'reveal')) && 'opacity-0',
              phase === 'reveal' && !reveal && 'motion-safe:scale-110',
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
            {phase === 'reveal' ? 'A Pokémon Hatched!' : 'Oh?'}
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
