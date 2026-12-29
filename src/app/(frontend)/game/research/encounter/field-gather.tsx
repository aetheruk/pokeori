'use client'

import { Heart, ShoppingBasket } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { type PointerEvent, useCallback, useEffect, useRef, useState } from 'react'
import { completeFieldResearch, startFieldResearch, type FieldResearchCompletionResult } from '@/app/(frontend)/game/field-research/actions'
import { GameTimer } from '@/components/game/shared/game-timer'
import { useGridActivityReturn } from '@/components/game/shared/GridActivityReturnContext'
import { PokemonRarityEggSprite } from '@/components/game/shared/PokemonRarityEggSprite'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
import { Button } from '@/components/ui/button'
import { ItemSprite } from '@/components/ui/item-sprite'
import { useAudioActions } from '@/context/AudioContext'
import { useGameActions } from '@/context/UserContext'
import type { GameItem } from '@/data/games'
import { useGameMusic } from '@/hooks/useGameMusic'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import {
  advanceGather, applyGatherEvent, createGatherState, gatherObjectY,
  GATHER_BASKET_HEIGHT, GATHER_BASKET_TOP, GATHER_BASKET_WIDTH, GATHER_BOARD,
  GATHER_EVENT_LIMIT, GATHER_ITEM_HEIGHT, GATHER_ITEM_WIDTH, GATHER_PLAY_MS,
  GATHER_POKEMON_HEIGHT, GATHER_POKEMON_WIDTH, GATHER_READY_MS,
  type GatherEvent, type GatherRound,
} from '@/utilities/research/field-gather'

const chipClass = 'flex min-h-8 items-center gap-1.5 rounded-full border border-game-border bg-game-surface-raised/95 px-3 py-1 text-xs font-bold text-game-ink shadow-sm'
const percent = (value: number) => `${value / GATHER_BOARD * 100}%`

function Basket() {
  return (
    <svg viewBox="0 0 88 48" preserveAspectRatio="none" className="pointer-events-none block size-full" aria-hidden="true">
      <path d="M4 12 13 39 23 47H65L75 39 84 12Z" fill="#432e20" />
      <path d="M8 14 18 38 25 43H63L70 38 80 14Z" fill="#c48b4c" />
      <path d="M13 23H75M16 30H72M19 37H69" stroke="#774b2d" strokeWidth="3" />
      <path d="M14 25H74M17 32H71M20 39H68" stroke="#e8b978" strokeWidth="1.5" />
      <path d="M26 17 23 23M38 17 35 23M50 17 47 23M62 17 59 23M30 25 27 30M42 25 39 30M54 25 51 30M66 25 63 30M29 32 26 37M41 32 38 37M53 32 50 37M65 32 62 37M34 39 32 43M46 39 44 43M58 39 56 43" stroke="#9b6233" strokeWidth="2.1" />
      <ellipse cx="44" cy="11" rx="42" ry="10" fill="#432e20" />
      <ellipse cx="44" cy="10" rx="38" ry="7.5" fill="#e2b16e" />
      <ellipse cx="44" cy="10" rx="31" ry="5" fill="#6b492d" />
      <ellipse cx="44" cy="10" rx="27" ry="3.5" fill="#382c20" />
    </svg>
  )
}

export function FieldGatherGame({ encounter, round, startTime }: {
  encounter: GameItem
  round: GatherRound
  startTime: number
}) {
  useGameMusic(encounter)
  const router = useRouter()
  const gridReturn = useGridActivityReturn()
  const { refreshUser } = useGameActions()
  const { playSfx } = useAudioActions()
  const live = useRef(createGatherState())
  const [view, setView] = useState(createGatherState)
  const events = useRef<GatherEvent[]>([])
  const pointer = useRef<number | null>(null)
  const board = useRef<HTMLDivElement>(null)
  const submitted = useRef<GatherEvent[] | null>(null)
  const submitting = useRef(false)
  const [completion, setCompletion] = useState<FieldResearchCompletionResult>()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [pickup, setPickup] = useState<{ count: number; x: number; at: number } | null>(null)
  const keyboardActive = useRef(false)
  const now = useCallback(() => Math.max(live.current.time, Date.now() - startTime, 0), [startTime])
  const publish = useCallback((before: number) => {
    const state = live.current
    if (state.collected.length > before) {
      setPickup({ count: state.collected.length - before, x: state.x, at: state.time })
      playSfx('good')
    }
    setView({ ...state, collected: [...state.collected] })
  }, [playSfx])

  const finish = useCallback(async () => {
    if (submitting.current) return
    if (!submitted.current) {
      submitted.current = [...events.current]
      pointer.current = null
      keyboardActive.current = false
      if (live.current.ended === 'collision') playSfx('bad')
    }
    submitting.current = true
    setSaving(true)
    setSaveError(false)
    try {
      const result = await completeFieldResearch(encounter.id, live.current.collected.length > 0, [],
        { startedAt: startTime, events: submitted.current })
      if (!result.success) setSaveError(true)
      else setCompletion(result)
    } catch {
      setSaveError(true)
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }, [encounter.id, playSfx, startTime])

  const record = useCallback((event: GatherEvent) => {
    if (submitted.current || live.current.ended) return
    const before = live.current.collected.length
    if (!applyGatherEvent(round, live.current, event)) return
    events.current.push(event)
    publish(before)
    if (live.current.ended) void finish()
  }, [finish, publish, round])

  const release = useCallback(() => {
    if (live.current.heldAt === null || live.current.ended || submitted.current) return
    pointer.current = null
    keyboardActive.current = false
    record({ type: 'up', t: Math.min(live.current.heldAt + GATHER_PLAY_MS, now()) })
  }, [now, record])

  useEffect(() => {
    let frame = 0
    let previousFrame = -40
    const tick = () => {
      if (submitted.current) return
      const before = live.current.collected.length
      advanceGather(round, live.current, now())
      if (live.current.ended) {
        publish(before)
        void finish()
        return
      }
      if (live.current.heldAt !== null && (live.current.time - previousFrame >= 30 || before !== live.current.collected.length)) {
        publish(before)
        previousFrame = live.current.time
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    const visibility = () => { if (document.hidden) release() }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('blur', release)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('blur', release)
    }
  }, [finish, now, publish, release, round])

  const pointerX = (event: PointerEvent) => {
    const bounds = board.current!.getBoundingClientRect()
    return Math.round(Math.max(0, Math.min(GATHER_BOARD, (event.clientX - bounds.left) / bounds.width * GATHER_BOARD)))
  }
  const press = (event: PointerEvent<HTMLButtonElement>) => {
    if (!event.isPrimary || event.button !== 0 || live.current.heldAt !== null || live.current.ended || !board.current) return
    try { board.current.setPointerCapture(event.pointerId) } catch { return }
    // This is a continuous drag, not a native tap/long-press control.
    if (event.pointerType === 'touch') event.preventDefault()
    pointer.current = event.pointerId
    record({ type: 'down', t: Math.min(GATHER_READY_MS, now()), x: pointerX(event) })
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId !== pointer.current || live.current.heldAt === null || live.current.ended) return
    const t = Math.min(live.current.heldAt + GATHER_PLAY_MS, now())
    if (events.current.length >= GATHER_EVENT_LIMIT - 1) { release(); return }
    if (t - (events.current.at(-1)?.t ?? 0) >= 12) record({ type: 'move', t, x: pointerX(event) })
  }
  const lift = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId === pointer.current) release()
  }
  const close = () => {
    refreshUser(true, completion?.invalidates)
    if (gridReturn) gridReturn.returnFromActivity(completion?.activitySuccess === true)
    else router.push('/game/explore')
  }
  const played = view.heldAt !== null
  const elapsed = played ? view.time - view.heldAt! : 0
  const result = completion && {
    success: completion.activitySuccess === true,
    rewards: completion.summary,
    expeditionProgress: completion.expeditionProgress,
    message: completion.message,
  }

  return (
    <main className="game-paper-first relative h-dvh overflow-hidden bg-cover bg-center"
      style={{ backgroundImage: `url(${encounter.background || '/backgrounds/grassy-route.avif'})` }}>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/35" />
      <div ref={board} data-gather-board role="application" aria-label="Gather playfield" className="absolute inset-y-0 inset-x-0 mx-auto w-full max-w-[min(32rem,70dvh)] touch-none select-none overflow-hidden"
        onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift}
        onContextMenu={(event) => event.preventDefault()}>
        {round.objects.map((object) => {
          const hazard = object.kind === 'pokemon'
          const y = gatherObjectY(object, elapsed)
          const visible = played && !view.ended && y > -50 && y < 1050 && !view.collected.includes(object.id)
          return (
            <div key={object.id} aria-hidden={!visible}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_2px_3px_rgba(0,0,0,0.55)]"
              style={{ left: percent(object.x), top: percent(y), width: percent(hazard ? GATHER_POKEMON_WIDTH : GATHER_ITEM_WIDTH),
                height: percent(hazard ? GATHER_POKEMON_HEIGHT : GATHER_ITEM_HEIGHT), visibility: visible ? 'visible' : 'hidden' }}>
              {object.kind === 'pokemon' ? (
                <div role="img" aria-label={getPokemonForm(object.formId)?.name || 'Pokémon'} className="size-full">
                  <TaskIconDisplay icon={{ type: 'pokemon', id: object.formId }} className="size-full" normalizeVisibleBounds="height" priority />
                </div>
              ) : object.drop.kind === 'egg' ? (
                <PokemonRarityEggSprite rarity={object.drop.rarity} alt={object.drop.label} className="size-full" imageClassName="size-full object-contain" sizes="48px" />
              ) : (
                <ItemSprite itemId={object.drop.itemId} alt={object.drop.label} width={48} height={48}
                  className="size-full object-contain" normalizeVisibleBounds="height" priority />
              )}
            </div>
          )
        })}
        <button type="button" data-gather-basket data-haptic-disabled aria-label="Hold the basket and drag left or right"
          className="game-focus-ring absolute z-10 touch-none select-none rounded-lg cursor-grab active:cursor-grabbing"
          // Avoid the global pressed-button brightness filter and nested SVG filters on
          // this moving sprite: iOS WebKit can drop the filtered compositing layer.
          style={{ left: percent(view.x - GATHER_BASKET_WIDTH / 2), top: percent(GATHER_BASKET_TOP), width: percent(GATHER_BASKET_WIDTH), height: percent(GATHER_BASKET_HEIGHT + 40), filter: 'none' }}
          onPointerDown={press}
          onKeyDown={(event) => {
            if (event.key === ' ' && !event.repeat && !played && !view.ended) {
              event.preventDefault()
              keyboardActive.current = true
              record({ type: 'down', t: Math.min(GATHER_READY_MS, now()), x: 500 })
            } else if (keyboardActive.current && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
              event.preventDefault()
              if (events.current.length >= GATHER_EVENT_LIMIT - 1) { release(); return }
              record({ type: 'move', t: Math.min(live.current.heldAt! + GATHER_PLAY_MS, now()),
                x: Math.max(0, Math.min(GATHER_BOARD, live.current.x + (event.key === 'ArrowLeft' ? -48 : 48))) })
            }
          }}
          onKeyUp={(event) => { if (event.key === ' ' && keyboardActive.current) { event.preventDefault(); release() } }}
          onBlur={() => { if (keyboardActive.current) release() }}>
          <span className="pointer-events-none absolute inset-x-0 top-0" style={{ height: `${GATHER_BASKET_HEIGHT / (GATHER_BASKET_HEIGHT + 40) * 100}%` }}><Basket /></span>
        </button>
        {pickup && !view.ended && view.time - pickup.at < 650 && (
          <span className="pointer-events-none absolute z-20 -translate-x-1/2 font-bold text-lg text-white drop-shadow-md"
            style={{ left: percent(pickup.x), top: percent(GATHER_BASKET_TOP - 60) }}>+{pickup.count}</span>
        )}
        {!played && !view.ended && (
          <div className="pointer-events-none absolute inset-x-3 bottom-[22%] text-center">
            <div className="inline-flex flex-col gap-1 rounded-xl bg-game-surface-raised/95 px-4 py-3 shadow-sm text-game-ink">
              <span className="font-bold text-sm">Hold the basket to begin</span>
              <span className="text-xs text-game-muted">Drag to collect items. Avoid Pokémon.</span>
            </div>
          </div>
        )}
      </div>
      <header className="pointer-events-none absolute inset-x-4 top-4 z-30 flex items-start gap-2">
        <div className={chipClass} role="status">
          <ShoppingBasket className="size-3.5" aria-hidden="true" />
          <span aria-hidden="true">{view.collected.length}</span>
          <span className="sr-only">{view.collected.length} items collected</span>
        </div>
        <div className={chipClass} role="status">
          <Heart className="size-3.5 fill-current text-game-danger" aria-hidden="true" />
          <span aria-hidden="true">{view.ended === 'collision' ? 0 : 1}</span>
          <span className="sr-only">{view.ended === 'collision' ? 0 : 1} heart left</span>
        </div>
        <div className="ml-auto">
          <GameTimer timeLeft={Math.max(0, Math.ceil((GATHER_PLAY_MS - elapsed) / 1000))} totalTime={GATHER_PLAY_MS / 1000} />
        </div>
      </header>
      {saving && <p role="status" className="absolute inset-x-0 bottom-4 text-center text-white drop-shadow">Saving items…</p>}
      {saveError && (
        <div className="absolute inset-x-4 bottom-4 z-40 flex flex-col gap-2 rounded-xl bg-game-surface-raised p-3">
          <p className="text-sm text-game-ink">Couldn't save your gathered items.</p>
          <Button onClick={() => void finish()}>Retry saving</Button>
          <Button variant="outline" onClick={close}>Return to Explore</Button>
        </div>
      )}
      {result && (
        <RewardResultOverlay result={result} background={encounter.background} icon={encounter.icon} iconAlt={encounter.name}
          title="Gather complete" onClose={close}
          secondaryAction={encounter.isEligibleForReplay && !gridReturn ? (
            <Button className="w-full" onClick={async () => {
              refreshUser(true, completion?.invalidates)
              const replay = await startFieldResearch(encounter.id, true)
              if (replay.success) router.refresh()
              else close()
            }}>Play Again</Button>
          ) : undefined} />
      )}
    </main>
  )
}
