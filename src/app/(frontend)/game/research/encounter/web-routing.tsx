'use client'

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RefreshCw, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { GameLoadingState } from '@/components/game/shared/GameLoadingState'
import { GameTimer } from '@/components/game/shared/game-timer'
import { PixelGridBoard } from '@/components/game/shared/pixel-grid-board'
import { GridPlayerToken } from '@/components/game/shared/grid-player-sprite'
import { RewardResultOverlay, type GenericResult } from '@/components/game/shared/RewardResultOverlay'
import { Button } from '@/components/ui/button'
import { useAudioActions } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
import { useGameMusic } from '@/hooks/useGameMusic'
import { startGame, completeGame } from '@/utilities/games/client-action-recovery'
import { getGridOverworldSpriteAppearance } from '@/data/games/overworld-sprites'
import type { GridPuzzleRockPushGameConfig } from '@/data/games/grid-puzzle'
import {
  WEB_COLOURS, initialWebState, stepWebRouting, webRoomAt,
  webInteractiveAt, webPointAhead, webPointKey, webConditionMet,
  type WebRoutingSettings, type WebRoutingState, type WebColour, type WebStrand, type WebDirection,
} from '@/utilities/research/web-routing'

const palette: Record<WebColour, string> = {
  red: '#ea6558', blue: '#7cbcff', green: '#9ddd70', amber: '#f3c45e',
}
const floor = '/games/grid-tiles/forest/floor/common.png'
const wood = '/games/grid-tiles/wooden-interior/floor/common.png'
const MOVE_MS = 160
const directionIcons = { up: ArrowUp, down: ArrowDown, left: ArrowLeft, right: ArrowRight }

function Silk({ strand, active }: { strand: WebStrand; active: boolean }) {
  const colour = strand.condition?.colour ? palette[strand.condition.colour] : '#eee6ce'
  return (
    <svg viewBox="0 0 48 48" aria-hidden className="absolute inset-0 h-full w-full overflow-visible">
      <g transform={strand.axis === 'vertical' ? 'rotate(90 24 24)' : undefined}>
        {active ? <>
          <path d="M0 10 Q24 17 48 10 M0 24 Q24 31 48 24 M0 38 Q24 31 48 38 M0 10 L48 38 M0 38 L48 10" fill="none" stroke="#302b20" strokeWidth="3" opacity=".55" />
          <path d="M0 10 Q24 17 48 10 M0 24 Q24 31 48 24 M0 38 Q24 31 48 38 M0 10 L48 38 M0 38 L48 10" fill="none" stroke={colour} strokeWidth="1.7" />
          <path d="M0 24 L48 24" stroke="#fff5d6" strokeWidth="1.6" />
        </> : <>
          <path d="M0 10 L12 19 M0 24 L14 27 M0 38 L14 30 M48 10 L36 19 M48 24 L34 27 M48 38 L34 30" stroke={colour} strokeWidth="1.7" opacity=".75" fill="none" />
          <path d="M15 24 L33 24" stroke={colour} strokeWidth="1" strokeDasharray="2 4" opacity=".35" />
        </>}
        {/* Paired knots encode polarity without relying solely on colour. */}
        {strand.condition && <g stroke="#362e22" strokeWidth="1.2">
          <circle cx="7" cy="24" r="3.5" fill={colour} />
          <circle cx="41" cy="24" r="3.5" fill={strand.condition.value ? colour : '#342e25'} />
        </g>}
      </g>
    </svg>
  )
}
function SilkReel({ colour, active }: { colour: WebColour; active: boolean }) {
  return (
    <svg viewBox="0 0 48 48" className="absolute inset-[2%] h-[96%] w-[96%] drop-shadow-md" aria-hidden>
      <ellipse cx="24" cy="40" rx="17" ry="5" fill="#2f291e" opacity=".42" />
      <path d="M6 35L10 11 16 11 15 35Z M33 35L32 11 38 11 42 35Z" fill="#92623a" stroke="#513820" strokeWidth="2" />
      <rect x="12" y="14" width="24" height="21" rx="8" fill={palette[colour]} stroke="#593d23" strokeWidth="2" />
      <path d="M16 17V32 M21 15V34 M26 15V34 M31 16V33" stroke="#fff5df" strokeWidth="2" opacity=".55" />
      <ellipse cx="13" cy="24" rx="5" ry="12" fill="#b98951" stroke="#583b23" strokeWidth="2" />
      <ellipse cx="35" cy="24" rx="5" ry="12" fill="#b98951" stroke="#583b23" strokeWidth="2" />
      <path d="M35 24 L42 24" stroke="#513820" strokeWidth="3" strokeLinecap="round" />
      <g transform={active ? 'rotate(-60 42 24)' : 'rotate(35 42 24)'}>
        <path d="M42 24 V13" stroke="#66482c" strokeWidth="4" strokeLinecap="round" />
        <circle cx="42" cy="12" r="4" fill={palette[colour]} stroke="#493721" strokeWidth="1.5" />
      </g>
      <circle cx="13" cy="24" r="2.5" fill="#583b23" />
      <rect x="19" y="6" width="10" height="7" rx="2" fill={active ? palette[colour] : '#332d25'} stroke="#694e32" strokeWidth="1" />
    </svg>
  )
}
/** A rope ladder leads between platforms; its destination remains accessible to screen readers. */
function SilkLadder({ destination }: { destination: number }) {
  return (
    <svg role="img" aria-label={`Passage to room ${destination}`} data-web-passage
      viewBox="0 0 48 48" className="absolute inset-[3%] h-[94%] w-[94%] drop-shadow-sm">
      <rect x="6" y="4" width="36" height="40" rx="5" fill="#533c25" stroke="#362b1e" strokeWidth="2" />
      <rect x="10" y="8" width="28" height="32" rx="3" fill="#241d16" stroke="#b78851" strokeWidth="1.8" />
      <path d="M15 6V41 M33 6V41" stroke="#18150f" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M15 6V41 M33 6V41" stroke="#e9d5a0" strokeWidth="3.8" strokeLinecap="round" />
      <path d="M15 8V41 M33 8V41" stroke="#ac8750" strokeWidth="1.1" strokeDasharray="2 3" />
      {[13, 22, 31, 39].map(y => <g key={y}>
        <path d={`M14 ${y}H34`} stroke="#352719" strokeWidth="5.5" strokeLinecap="round" />
        <path d={`M14 ${y - .5}H34`} stroke="#b9854a" strokeWidth="3.4" strokeLinecap="round" />
        <path d={`M15 ${y - 1.5}H33`} stroke="#efd2a0" strokeWidth="1" strokeLinecap="round" />
      </g>)}
      <circle cx="15" cy="6" r="3.2" fill="#bb8f4d" stroke="#4b3621" strokeWidth="1.3" />
      <circle cx="33" cy="6" r="3.2" fill="#bb8f4d" stroke="#4b3621" strokeWidth="1.3" />
    </svg>
  )
}
export function WebRoutingGame({
  encounter, initialState: _initialState, routing,
  actions,
}: {
  encounter: GridPuzzleRockPushGameConfig
  initialState?: any
  routing: WebRoutingSettings
  actions?: { start: typeof startGame; complete: typeof completeGame }
}) {
  useGameMusic(encounter)
  const { user, refreshUser } = useUser()
  const { playSfx } = useAudioActions()
  const router = useRouter()
  const start = actions?.start || startGame
  const complete = actions?.complete || completeGame
  const [state, setState] = useState(() => initialWebState(routing))
  const stateRef = useRef(state)
  const [facing, setFacing] = useState<WebDirection>('down')
  const facingRef = useRef<WebDirection>('down')
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string>()
  const [result, setResult] = useState<GenericResult | null>(null)
  const [ended, setEnded] = useState(false)
  const endedRef = useRef(false)
  const [timeLeft, setTimeLeft] = useState(encounter.settings.timeLimit || 1800)
  const [count, setCount] = useState(0)
  const history = useRef<{ action: string; before: WebRoutingState }[]>([])
  const invalidates = useRef<import('@/utilities/requirements/analysis').GameDataKeys[] | undefined>(undefined)
  const actionTime = useRef(0)
  const starting = useRef(false)
  const timer = encounter.settings.timeLimit || 1800
  const init = useCallback(async () => {
    if (starting.current) return
    starting.current = true
    setError(undefined)
    try {
      const response = await start(encounter.id)
      if (!response.success) { setError(response.error || 'Unable to enter the gym.'); return }
      setTimeLeft(response.restored && response.expiry ? Math.max(0, Math.floor((response.expiry - Date.now()) / 1000)) : timer)
      setReady(true)
    } catch { setError('Unable to enter the gym.') }
    finally { starting.current = false }
  }, [encounter.id, start, timer])
  useEffect(() => { void init() }, [init])
  const settle = useCallback(async (win: boolean, reason?: string) => {
    if (endedRef.current) return
    endedRef.current = true
    setEnded(true)
    playSfx(win ? 'good' : 'bad')
    try {
      const response = await complete(encounter.id, win, undefined, undefined, undefined, [], undefined,
        { kind: 'rock-push', moves: history.current.map(entry => entry.action) })
      invalidates.current = response.invalidates
      setResult({
        success: win && response.success && response.activitySuccess !== false,
        message: win && response.success && response.activitySuccess !== false ? 'Gym Trial Complete!' : response.error || reason || 'Unable to complete this trial.',
        rewards: response.summary,
      })
    } catch { setResult({ success: false, message: 'Unable to complete this trial. Please try again.' }) }
  }, [complete, encounter.id, playSfx])
  useEffect(() => {
    if (!ready || ended) return
    const interval = setInterval(() => setTimeLeft(previous => Math.max(0, previous - 1)), 1000)
    return () => clearInterval(interval)
  }, [ready, ended])
  useEffect(() => { if (ready && timeLeft === 0) void settle(false, 'Time up!') }, [ready, timeLeft, settle])
  const issue = useCallback((action: string) => {
    if (!ready || endedRef.current || Date.now() - actionTime.current < MOVE_MS) return
    if (!action.startsWith('interact:')) {
      facingRef.current = action as WebDirection
      setFacing(facingRef.current)
    }
    const next = stepWebRouting(routing, stateRef.current, action)
    if (!next) return
    actionTime.current = Date.now()
    history.current.push({ before: stateRef.current, action })
    stateRef.current = next
    setState(next)
    setCount(history.current.length)
    if (action.startsWith('interact:')) playSfx('good')
    if (next.solved) void settle(true)
    else if (encounter.settings.maxMoves && history.current.length >= encounter.settings.maxMoves) void settle(false, 'Move limit reached.')
  }, [ready, routing, settle, encounter.settings.maxMoves, playSfx])
  const interact = useCallback(() => issue(`interact:${facingRef.current}`), [issue])
  useEffect(() => {
    const keys: Record<string, WebDirection> = { ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right', w:'up', s:'down', a:'left', d:'right' }
    const handler = (e: KeyboardEvent) => {
      const direction = keys[e.key]
      if (direction) { e.preventDefault(); issue(direction) }
      else if (e.key === 'e' || e.key === 'Enter') { e.preventDefault(); interact() }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [issue, interact])
  const restore = (previous: WebRoutingState) => { stateRef.current = previous; setState(previous); setCount(history.current.length) }
  const undo = () => {
    if (endedRef.current) return
    const previous = history.current.pop()
    if (previous) restore(previous.before)
  }
  const restart = () => {
    if (endedRef.current) return
    history.current = []
    restore(initialWebState(routing))
    facingRef.current = 'down'; setFacing('down')
  }
  if (!ready) return error ? (
    <div className="grid min-h-dvh place-items-center p-6"><div className="flex flex-col gap-4">
      <p role="alert">{error}</p><Button onClick={() => void init()}>Try again</Button>
    </div></div>
  ) : <GameLoadingState label="Loading Grid Adventure" fullscreen />
  const room = webRoomAt(routing, state)!
  const currentRoom = routing.rooms.indexOf(room) + 1
  const points = new Set(room.platforms.map(webPointKey))
  const strands = new Map(room.strands.map(strand => [webPointKey(strand), strand]))
  const switches = new Map(room.switches.map(reel => [webPointKey(reel), reel]))
  const doors = new Map(room.doors.map(door => [webPointKey(door), door]))
  const npc = getGridOverworldSpriteAppearance(routing.finishSpriteId, 'down')
  const canInteract = webInteractiveAt(room, webPointAhead(state, facing))
  const cells = Array.from({ length: routing.size * routing.size }, (_, i) => ({ x: i % routing.size, y: Math.floor(i / routing.size) }))
  return (
    <div data-web-routing-game data-web-moves={count} className="relative flex min-h-dvh flex-col items-center overflow-hidden bg-game-canvas p-4">
      <header className="flex w-full items-center gap-2">
        <div role="status" className="rounded-full border border-game-border bg-game-surface-raised px-3 py-1 text-xs font-bold text-game-ink shadow-sm" aria-label={`Room ${currentRoom} of ${routing.rooms.length}`}>{currentRoom}/{routing.rooms.length}</div>
        <fieldset className="m-0 flex gap-2 rounded-full border border-game-border bg-game-surface-raised px-3 py-2 shadow-sm" aria-label="Silk switch states">
          {WEB_COLOURS.map(colour => <span key={colour} role="img" aria-label={`${colour}: ${state.flags[colour] ? 'on' : 'off'}`} title={`${colour}: ${state.flags[colour] ? 'on' : 'off'}`} className="h-3 w-3 rounded-full border-2" style={{ borderColor: palette[colour], backgroundColor: state.flags[colour] ? palette[colour] : '#392f25', boxShadow: state.flags[colour] ? `0 0 5px ${palette[colour]}` : undefined }} />)}
        </fieldset>
        <GameTimer className="ml-auto shrink-0" timeLeft={timeLeft} totalTime={timer} />
      </header>
      <div className="flex w-full flex-1 items-center justify-center py-4">
        <PixelGridBoard cols={routing.size} rows={routing.size} denseFit ariaLabel="Azalea Gym silk puzzle board" className="relative isolate overflow-hidden rounded-lg shadow-xl ring-4 ring-[#354c35]/60">
          {cells.map(point => {
            const key = webPointKey(point)
            const strand = strands.get(key)
            const reel = switches.get(key)
            const door = doors.get(key)
            const goal = room.finish && webPointKey(room.finish) === key
            const platform = points.has(key)
            const rim = [
              [0,-1,'inset 0 2px 0 #e2c29290'],
              [0,1,'inset 0 -3px 0 #543b24cc'],
              [-1,0,'inset 2px 0 0 #b89464a0'],
              [1,0,'inset -2px 0 0 #543b24aa'],
            ] as const
            const platformEdge = rim.filter(([dx,dy]) => !points.has(webPointKey({x:point.x+dx,y:point.y+dy})))
              .map(([, , shadow]) => shadow).join(', ')
            return <div key={key} data-web-cell={key} data-web-active={strand ? webConditionMet(strand.condition, state.flags) : undefined} className="relative overflow-visible" style={{
              backgroundImage: `url('${platform ? wood : floor}')`, backgroundSize: '100% 100%', imageRendering:'pixelated',
              boxShadow: platform ? platformEdge || undefined : 'inset 0 0 0 100px #102f20a8',
            }}>
              {strand && <Silk strand={strand} active={webConditionMet(strand.condition, state.flags)} />}
              {door && <SilkLadder destination={routing.rooms.findIndex(candidate => candidate.id === door.targetRoom) + 1} />}
              {reel && <div role="img" className="absolute inset-0" aria-label={`${reel.colour} silk reel`}><SilkReel colour={reel.colour} active={state.flags[reel.colour]} /></div>}
              {goal && npc && <span role="img" aria-label="Bugsy" className="absolute inset-0 z-20" style={{ backgroundImage: `url('${npc.src}')`, backgroundSize: npc.backgroundSize, backgroundPosition: npc.backgroundPosition, imageRendering: 'pixelated' }} />}
            </div>
          })}
          <div className="pointer-events-none absolute inset-0">
            <GridPlayerToken key={state.roomId} iconId={encounter.settings.playerIconId || user?.icon} gender={user?.trainerGender} facing={facing} position={state.position} step={count} durationMs={MOVE_MS} />
          </div>
        </PixelGridBoard>
      </div>
      <div className="flex w-full max-w-[min(92vw,500px)] items-center gap-3 pb-2">
        <Button size="icon" variant="outline" className="rounded-full bg-game-surface-raised" onClick={undo} disabled={count === 0 || ended} aria-label="Undo move"><Undo2 className="h-5 w-5" /></Button>
        <Button size="icon" variant="outline" className="rounded-full bg-game-surface-raised" onClick={restart} disabled={ended} aria-label="Restart puzzle"><RefreshCw className="h-5 w-5" /></Button>
      </div>
      <div className="mb-5 w-full max-w-[200px] flex-none">
        <div className="mb-2 flex justify-center">
          <Button size="icon" className="h-12 w-12 rounded-full border-2 border-game-charcoal bg-game-charcoal text-2xl font-black text-game-cream disabled:opacity-35" onClick={interact} disabled={!canInteract || ended} aria-label={canInteract === 'finish' ? 'Speak to Bugsy' : canInteract ? `Turn ${canInteract.colour} silk reel` : 'No object in front to interact with'}>A</Button>
        </div>
        <div className="mx-auto grid grid-cols-3 gap-2">
          {(['blank', 'up', 'blank', 'left', 'down', 'right'] as const).map((direction, i) => {
            if (direction === 'blank') return <div key={i} />
            const Arrow = directionIcons[direction]
            return <Button key={direction} variant="outline" size="lg" className="h-16 border border-game-moss bg-game-surface-raised text-game-ink" disabled={ended} onClick={() => issue(direction)} aria-label={`Move ${direction}`}><Arrow /></Button>
          })}
        </div>
      </div>
      {result && <RewardResultOverlay result={result} background={encounter.background} icon={encounter.icon} iconAlt={encounter.name} title={result.success ? 'Success' : 'Fail'} onClose={() => { refreshUser(false, invalidates.current); router.push('/game/explore') }} />}
    </div>
  )
}
