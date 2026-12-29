'use client'

import { GameLoadingState } from '@/components/game/shared/GameLoadingState'

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CircleDot,
  EyeOff,
  Footprints,
  Heart,
  RefreshCw,
  Star,
  Undo2,
} from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameTimer } from '@/components/game/shared/game-timer'
import { GridPrizePot } from '@/components/game/shared/grid-prize-pot'
import { PixelGridBoard } from '@/components/game/shared/pixel-grid-board'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
import {
  GRID_PLAYER_MOVE_MS,
  GridPlayerToken,
} from '@/components/game/shared/grid-player-sprite'
import { Button } from '@/components/ui/button'
import { useAudioActions } from '@/context/AudioContext'
import { useUser } from '@/context/UserContext'
import type {
  GridPuzzleRockPushGameConfig,
  GridPuzzleRockPushSettings,
} from '@/data/games/grid-puzzle'
import type { RockPushScreenConfig } from '@/data/games/rock-push/types'
import {
  getGridObstacleParts,
  getGridObjectDefinition,
  isGridBoundaryWall,
  getGridWallMask,
  isGridBackWallOnly,
  gridObjects,
  resolveGridFloorSource,
  resolveGridBackWallSource,
  resolveGridGoalSource,
  resolveGridObstacleSources,
  resolveGridTileSources,
  resolveGridWallMarkerSource,
  resolveGridWallMarkerScale,
  resolveGridWallMarkerVerticalOffset,
  resolveGridWallSource,
} from '@/data/games/grid-tiles'
import { mapCriteriaToDisplayItem } from '@/components/game/shared/criteria-mapping'
import type { TaskCondition } from '@/data/tasks/types'
import { PokemonSelectionList } from '@/components/game/shared/PokemonSelectionList'
import { useRarePokemonLossConfirmation } from '@/components/game/shared/rare-pokemon-loss-confirmation'
import { GridAdventurePartyManager } from './grid-adventure-party-manager'
import type { Pokemon } from '@/payload-types'
import type {
  GridObjectDefinition,
  GridObjectLibrary,
  GridObjectPlacement,
  GridObjectInteractionType,
  GridObjectVictoryMode,
} from '@/data/games/grid-tiles'
import { useGameMusic } from '@/hooks/useGameMusic'
import { cn } from '@/lib/utils'
import {
  getRockPushPositionKey,
  getRockPushSidePassage,
  getRockPushPrizeId,
  getRockPushPrizeReward,
  getRockPushPrizeRewards,
  getRockPushScopedPrizeId,
} from '@/utilities/research/rock-push'
import {
  completeGame,
  startGame,
} from '@/utilities/games/client-action-recovery'
import { startBattle } from '@/app/(frontend)/game/battles/actions'
import { startEncounter } from '@/app/(frontend)/game/locations/encounter/actions'
import { startFieldResearch } from '@/app/(frontend)/game/field-research/actions'
import { prepareGridAdventureInteraction } from '@/app/(frontend)/game/games/grid-adventure-actions'
import { getGridActivityRouteForId } from '@/utilities/games/activity-domain'
import { EndlessCollectibleSprite } from './endless-collectibles'
import { GridPokemonSprite } from '@/components/game/shared/GridPokemonSprite'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import {
  getGridOverworldSpriteAppearance,
  getTrainerOverworldSpriteId,
} from '@/data/games/overworld-sprites'

interface RockPushGameProps {
  encounter: GridPuzzleRockPushGameConfig
  initialState?: any
  actions?: { start: typeof startGame }
}

type CellType = 'empty' | 'wall' | 'hole' | 'ice'

interface Position {
  x: number
  y: number
}

interface GridObjectInteraction {
  key: string
  placement: GridObjectPlacement
  definition: GridObjectDefinition
  type: GridObjectInteractionType
  targetId: string
  victory: GridObjectVictoryMode
  removeOnSuccess: boolean
  canInteract: boolean
  unmetCriteria: TaskCondition[]
  consumedPokemonCount: number
  eligiblePokemon: Pokemon[]
}

type FacingDirection = 'up' | 'down' | 'left' | 'right'
const directionDeltas: Record<FacingDirection, Position> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}
const isFacingDirection = (value: unknown): value is FacingDirection =>
  value === 'up' || value === 'down' || value === 'left' || value === 'right'

interface RockState extends Position {
  id: string
}

interface MoveSnapshot {
  proofLength: number
  activeScreenId: string
  screenStates: Record<string, ScreenRuntimeState>
  grid: CellType[][]
  rocks: RockState[]
  playerPos: Position
  rocksSolved: number
  moves: number
  collectedPrizeIds: string[]
  clearedObjectKeys: string[]
  successfulObjectKeys: string[]
}

interface PendingGridObjectResult {
  key: string
  victory: GridObjectVictoryMode
  removeOnSuccess: boolean
  outcome: 'won' | 'lost'
}

interface ScreenRuntimeState {
  id: string
  grid: CellType[][]
  rocks: RockState[]
  rocksSolved: number
  gridSize: { w: number; h: number }
}

interface GridObjectResumeState {
  moveProof?: string[]
  encounterId: string
  activeScreenId: string
  grid: CellType[][]
  rocks: RockState[]
  playerPos: Position
  rocksSolved: number
  moves: number
  lives?: number
  collectedPrizeIds: string[]
  clearedObjectKeys: string[]
  successfulObjectKeys?: string[]
  pendingObjectKey: string
  pendingVictory: GridObjectVictoryMode
  pendingRemoveOnSuccess?: boolean
  pendingFacing?: FacingDirection
  pendingOutcome?: 'won' | 'lost'
  screenStates?: Record<string, ScreenRuntimeState>
}

interface SlideResult {
  position: Position
  path: Position[]
}

interface MovementDurations {
  player: number
  rocks: Record<string, number>
}

const cloneGrid = (source: CellType[][]) => source.map((row) => [...row])

const cloneRocks = (source: RockState[]) => source.map((rock) => ({ ...rock }))

const cloneScreenStates = (source: Record<string, ScreenRuntimeState>) =>
  Object.fromEntries(
    Object.entries(source).map(([screenId, state]) => [
      screenId,
      {
        ...state,
        grid: cloneGrid(state.grid),
        rocks: cloneRocks(state.rocks),
        gridSize: { ...state.gridSize },
      },
    ]),
  )

const blockerCells: CellType[] = ['wall']
const defaultMoveDurationMs = GRID_PLAYER_MOVE_MS

const isSamePosition = (a: Position, b: Position) => a.x === b.x && a.y === b.y

const getTileDistance = (from: Position, to: Position) =>
  Math.abs(from.x - to.x) + Math.abs(from.y - to.y)

const getSlideDuration = (from: Position, to: Position) => {
  const distance = getTileDistance(from, to)
  if (distance <= 1) return defaultMoveDurationMs
  return Math.min(1200, defaultMoveDurationMs + (distance - 1) * 160)
}

const detectDeadlockedRocks = (grid: CellType[][], rocks: RockState[]) => {
  const blocked = (x: number, y: number) =>
    y < 0 ||
    y >= grid.length ||
    x < 0 ||
    x >= (grid[0]?.length || 0) ||
    blockerCells.includes(grid[y][x])

  return new Set(
    rocks
      .filter((rock) => {
        if (grid[rock.y]?.[rock.x] === 'hole') return false

        const verticalBlocked =
          blocked(rock.x, rock.y - 1) || blocked(rock.x, rock.y + 1)
        const horizontalBlocked =
          blocked(rock.x - 1, rock.y) || blocked(rock.x + 1, rock.y)
        return verticalBlocked && horizontalBlocked
      })
      .map((rock) => rock.id),
  )
}

const getRockPushScreens = (
  settings: GridPuzzleRockPushSettings,
): RockPushScreenConfig[] => {
  if (settings.screens?.length) return settings.screens

  return [
    {
      id: 'main',
      grid_size: settings.grid_size,
      boulders: settings.boulders || [],
      holes: settings.holes || [],
      barriers: settings.barriers || [],
      ice: settings.ice || [],
      winTiles: settings.winTiles || [],
      teleporters: settings.teleporters || [],
      prizes: settings.prizes || [],
      objects: settings.objects || [],
    },
  ]
}

const buildScreenRuntimeState = (
  screen: RockPushScreenConfig,
  fallbackGridSize: number,
  fallbackTilePaletteId?: RockPushScreenConfig['tilePaletteId'],
): ScreenRuntimeState => {
  const size = screen.grid_size || fallbackGridSize || 8
  const tilePaletteId = screen.tilePaletteId || fallbackTilePaletteId
  const authoredGrid: CellType[][] = []

  for (let y = 0; y < size; y++) {
    const row: CellType[] = []
    for (let x = 0; x < size; x++) {
      row.push(isGridBoundaryWall(tilePaletteId, x, y, size) ? 'wall' : 'empty')
    }
    authoredGrid.push(row)
  }

  for (const barrier of screen.barriers || []) {
    if (authoredGrid[barrier.y]?.[barrier.x]) {
      authoredGrid[barrier.y][barrier.x] = 'wall'
    }
  }

  for (const ice of screen.ice || []) {
    if (authoredGrid[ice.y]?.[ice.x] === 'empty') {
      authoredGrid[ice.y][ice.x] = 'ice'
    }
  }

  for (const hole of screen.holes || []) {
    if (authoredGrid[hole.y]?.[hole.x] !== 'wall') {
      authoredGrid[hole.y][hole.x] = 'hole'
    }
  }

  return {
    id: screen.id,
    grid: authoredGrid,
    rocks: (screen.boulders || []).map((rock, index) => ({
      id: `${screen.id}-rock-${index}`,
      ...rock,
    })),
    rocksSolved: 0,
    gridSize: { w: size, h: size },
  }
}

export function RockPushGame({ encounter, initialState, actions }: RockPushGameProps) {
  useGameMusic(encounter)
  const { confirmPermanentLoss, rarePokemonLossWarning } = useRarePokemonLossConfirmation()
  const { user, refreshUser } = useUser()
  const completionInvalidatesRef = useRef<import('@/utilities/requirements/analysis').GameDataKeys[] | undefined>(undefined)
  const { playSfx } = useAudioActions()
  const router = useRouter()
  const start = actions?.start ?? startGame
  const screenConfigs = useMemo(
    () => getRockPushScreens(encounter.settings),
    [encounter.settings],
  )
  const hasAuthoredScreens = !!encounter.settings.screens?.length
  const configuredLives = encounter.settings.lives
  const initialLives =
    typeof configuredLives === 'number' &&
    Number.isInteger(configuredLives) &&
    configuredLives > 0
      ? configuredLives
      : null

  // Game State
  const [activeScreenId, setActiveScreenId] = useState(
    encounter.settings.startScreen || screenConfigs[0]?.id || 'main',
  )
  const [screenStates, setScreenStates] = useState<
    Record<string, ScreenRuntimeState>
  >({})
  const [grid, setGrid] = useState<CellType[][]>([])
  const [rocks, setRocks] = useState<RockState[]>([])
  const [playerPos, setPlayerPos] = useState<Position>({ x: 0, y: 0 })
  const [gridSize, setGridSize] = useState({ w: 8, h: 8 }) // Fixed size for now
  const [facing, setFacing] = useState<FacingDirection>('down')
  const [history, setHistory] = useState<MoveSnapshot[]>([])
  const [blockedOffset, setBlockedOffset] = useState<Position | null>(null)
  const [fallingRock, setFallingRock] = useState<RockState | null>(null)
  const [pushedRockId, setPushedRockId] = useState<string | null>(null)
  const [isSliding, setIsSliding] = useState(false)
  const [movementDurations, setMovementDurations] = useState<MovementDurations>(
    {
      player: defaultMoveDurationMs,
      rocks: {},
    },
  )
  const [deadlockedRockIds, setDeadlockedRockIds] = useState<Set<string>>(
    new Set(),
  )
  const [collectedPrizeIds, setCollectedPrizeIds] = useState<Set<string>>(
    new Set(),
  )
  const [clearedObjectKeys, setClearedObjectKeys] = useState<Set<string>>(
    new Set(),
  )
  const [successfulObjectKeys, setSuccessfulObjectKeys] = useState<Set<string>>(
    new Set(),
  )
  const [pendingObjectResult, setPendingObjectResult] =
    useState<PendingGridObjectResult | null>(null)
  const handledGridObjectResultRef =
    useRef<PendingGridObjectResult | null>(null)
  const [revealedBarrierKeys, setRevealedBarrierKeys] = useState<Set<string>>(
    new Set(),
  )
  const blockedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const slideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const slidingRef = useRef(false)
  const moveProofRef = useRef<string[]>([])

  const [gameStarted, setGameStarted] = useState(false)
  const [gameInitialized, setGameInitialized] = useState(false)
  const [initializationError, setInitializationError] = useState<string | null>(
    null,
  )
  const [gameEnded, setGameEnded] = useState(false)
  const [result, setResult] = useState<any | null>(null)
  const [gridObjectEligibilityMessage, setGridObjectEligibilityMessage] =
    useState<string | null>(null)
  const [pendingPokemonSelection, setPendingPokemonSelection] = useState<{
    interaction: GridObjectInteraction
    selectedPokemonIds: string[]
  } | null>(null)

  const [rocksSolved, setRocksSolved] = useState(0)
  const [timeLeft, setTimeLeft] = useState(encounter.settings.timeLimit || 120)
  const [lives, setLives] = useState<number | null>(initialLives)
  const [moves, setMoves] = useState(0)
  const [maxMoves, setMaxMoves] = useState<number | null>(null)
  const totalRocks = screenConfigs.reduce(
    (sum, screen) => sum + (screen.holes || []).length,
    0,
  )
  const pushablePokemonFormId = encounter.settings.pushablePokemonFormId
  const pushablePokemonName = pushablePokemonFormId ? getPokemonForm(pushablePokemonFormId)?.name || 'Pokémon' : undefined
  const hasPushableRocks = screenConfigs.some(
    (screen) => (screen.boulders || []).length > 0,
  )
  const hasBattleContent = screenConfigs.some((screen) =>
    (screen.objects || []).some(
      (placement) => placement.interaction?.type === 'battle',
    ),
  )
  const requiredActivitySuccesses =
    encounter.settings.winCondition?.type === 'activity-successes'
      ? encounter.settings.winCondition.count
      : null
  const cashOutPot = encounter.settings.orderedBattleCashOut
    ? screenConfigs.reduce((pot, screen) => {
      screen.prizes?.forEach((prize, index) => {
        for (const reward of getRockPushPrizeRewards(prize)) {
          if (reward.type === 'xp' && reward.skill === 'battling') pot.hasTrainerXp = true
          if (typeof reward.quantity !== 'number' ||
            !collectedPrizeIds.has(getRockPushScopedPrizeId(prize, index, screen.id))) continue
          if (reward.type === 'currency' && reward.targetId === 'pokedollars') pot.money += reward.quantity
          if (reward.type === 'xp' && reward.skill === 'battling') pot.trainerXp += reward.quantity
        }
      })
      return pot
    }, { money: 0, trainerXp: 0, hasTrainerXp: false })
    : null
  const activeScreenConfig =
    screenConfigs.find((screen) => screen.id === activeScreenId) ||
    screenConfigs[0]
  const prizes = activeScreenConfig?.prizes || []
  const objects = activeScreenConfig?.objects || []
  const teleporters = activeScreenConfig?.teleporters || []
  const winTiles = activeScreenConfig?.winTiles || []
  // A win tile in the reserved back-wall row is still a playable doorway.
  // Keep the architectural wall art, but let the player enter that cell.
  const wallPassageKeys = useMemo(
    () => new Set([
      ...winTiles.filter(({ y }) => y === 0).map(getRockPushPositionKey),
      ...teleporters.filter(({ y }) => y === 0).map(getRockPushPositionKey),
    ]),
    [teleporters, winTiles],
  )
  const displayRocksSolved = Object.entries(screenStates).reduce(
    (sum, [screenId, state]) =>
      sum + (screenId === activeScreenId ? rocksSolved : state.rocksSolved),
    0,
  )

  const getGridObjectKey = (
    placement: GridObjectPlacement,
    index: number,
    screenId = activeScreenId,
  ) => `${screenId}:${placement.id || `${placement.objectId}-${index}`}`

  const getGridObjectInteraction = (
    position: Position,
    screenId = activeScreenId,
  ): GridObjectInteraction | null => {
    const screen = screenConfigs.find((entry) => entry.id === screenId)
    for (const [index, placement] of (screen?.objects || []).entries()) {
      const definition = getGridObjectDefinition(
        gridObjects as GridObjectLibrary,
        placement.objectId,
      )
      const interaction = placement.interaction
      if (
        !definition ||
        !interaction ||
        definition.interaction !== interaction.type
      ) {
        continue
      }
      const key = getGridObjectKey(placement, index, screenId)
      if (clearedObjectKeys.has(key)) continue
      const inFootprint =
        position.x >= placement.x &&
        position.x < placement.x + definition.size.cols &&
        position.y >= placement.y &&
        position.y < placement.y + definition.size.rows
      if (!inFootprint) continue
      return {
        key,
        placement,
        definition,
        type: interaction.type,
        targetId: interaction.targetId,
        victory: interaction.victory,
        removeOnSuccess: placement.removeOnSuccess !== false,
        canInteract:
          (encounter.settings as any).gridAdventureObjectEligibility?.[key]
            ?.canInteract !== false,
        unmetCriteria:
          ((encounter.settings as any).gridAdventureObjectEligibility?.[key]
            ?.unmetCriteria || []) as TaskCondition[],
        consumedPokemonCount:
          (encounter.settings as any).gridAdventureObjectEligibility?.[key]
            ?.consumedPokemonCount || 0,
        eligiblePokemon:
          ((encounter.settings as any).gridAdventureObjectEligibility?.[key]
            ?.eligiblePokemon || []) as Pokemon[],
      }
    }
    return null
  }

  const isBlockingGridObject = (
    position: Position,
    screenId = activeScreenId,
  ) => {
    const screen = screenConfigs.find((entry) => entry.id === screenId)
    for (const [index, placement] of (screen?.objects || []).entries()) {
      const definition = getGridObjectDefinition(
        gridObjects as GridObjectLibrary,
        placement.objectId,
      )
      if (!definition) continue
      const inFootprint =
        position.x >= placement.x &&
        position.x < placement.x + definition.size.cols &&
        position.y >= placement.y &&
        position.y < placement.y + definition.size.rows
      if (!inFootprint) continue

      const key = getGridObjectKey(placement, index, screenId)
      const interactive =
        placement.interaction &&
        definition.interaction === placement.interaction.type
      if (interactive) return !clearedObjectKeys.has(key)
      if (
        definition.collision === 'solid' ||
        definition.collision === 'pushable'
      ) {
        return true
      }
    }
    return false
  }

  const getGridObjectInteractionAhead = () => {
    const delta = directionDeltas[facing]
    return getGridObjectInteraction({
      x: playerPos.x + delta.x,
      y: playerPos.y + delta.y,
    })
  }

  const initializingRef = useRef(false)

  // A second start must not consume an already-restored room checkpoint.
  const initGame = useCallback(async () => {
    if (initializingRef.current) return
    initializingRef.current = true
    setInitializationError(null)
    try {
      const res = await start(encounter.id)
      if (!res.success) {
        console.error('Failed to start:', res.error)
        setInitializationError(res.error || 'Unable to start this adventure.')
        return
      }

      setGameEnded(false)
      setResult(null)
      setPendingObjectResult(null)
      setMoves(0)
      moveProofRef.current = []
      setRocksSolved(0) // Reset logical progress for the puzzle
      setHistory([])
      setBlockedOffset(null)
      setFallingRock(null)
      setPushedRockId(null)
      setIsSliding(false)
      slidingRef.current = false
      if (slideTimerRef.current) clearTimeout(slideTimerRef.current)
      setMovementDurations({
        player: defaultMoveDurationMs,
        rocks: {},
      })
      setCollectedPrizeIds(new Set())
      setClearedObjectKeys(new Set())
      setSuccessfulObjectKeys(new Set())
      setRevealedBarrierKeys(new Set())
      setLives(initialLives)

      if (res.restored && res.expiry) {
        const remaining = Math.max(
          0,
          Math.floor((res.expiry - Date.now()) / 1000),
        )
        setTimeLeft(remaining)
      } else {
        setTimeLeft(encounter.settings.timeLimit || 120)
      }

      const nextScreenStates = Object.fromEntries(
        screenConfigs.map((screen) => [
          screen.id,
          buildScreenRuntimeState(
            screen,
            encounter.settings.grid_size || 8,
            encounter.settings.tilePaletteId,
          ),
        ]),
      )

      let resumeState: GridObjectResumeState | null = null
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href)
        if (url.searchParams.get('gridReturn') === '1') {
          try {
            const serialized = window.sessionStorage.getItem(
              `grid-puzzle-resume:${encounter.id}`,
            )
            if (serialized) {
              const parsed = JSON.parse(serialized) as GridObjectResumeState
              if (
                parsed.encounterId === encounter.id &&
                parsed.grid?.length &&
                parsed.playerPos &&
                parsed.pendingObjectKey &&
                (parsed.pendingVictory === 'win' ||
                  parsed.pendingVictory === 'clear')
              ) {
                if (!isFacingDirection(parsed.pendingFacing)) {
                  parsed.pendingFacing = undefined
                }
                if (!parsed.pendingFacing && parsed.moveProof?.length) {
                  const lastMove = parsed.moveProof[parsed.moveProof.length - 1]
                  const legacyFacing = isFacingDirection(lastMove)
                    ? lastMove
                    : undefined
                  const legacyDelta = legacyFacing
                    ? directionDeltas[legacyFacing]
                    : undefined
                  const legacyInteraction = getGridObjectInteraction(
                    parsed.playerPos,
                    parsed.activeScreenId,
                  )
                  if (
                    legacyDelta &&
                    legacyFacing &&
                    legacyInteraction?.key === parsed.pendingObjectKey
                  ) {
                    parsed.playerPos = {
                      x: parsed.playerPos.x - legacyDelta.x,
                      y: parsed.playerPos.y - legacyDelta.y,
                    }
                    parsed.moves = Math.max(0, parsed.moves - 1)
                    parsed.moveProof = parsed.moveProof.slice(0, -1)
                    parsed.pendingFacing = legacyFacing
                  }
                }
                const outcome = url.searchParams.get('outcome')
                if (outcome === 'won' || outcome === 'lost') {
                  parsed.pendingOutcome = outcome
                  if (outcome === 'won' && parsed.pendingFacing) {
                    parsed.moveProof = [
                      ...(parsed.moveProof || []),
                      `interact:${parsed.pendingFacing}`,
                    ]
                  }
                }
                resumeState = parsed
                window.sessionStorage.removeItem(
                  `grid-puzzle-resume:${encounter.id}`,
                )
              }
            }
          } catch {
            // Ignore malformed or unavailable browser session state.
          }
        }
      }

      if (resumeState) {
        moveProofRef.current = resumeState.moveProof || []
        if (resumeState.pendingFacing) setFacing(resumeState.pendingFacing)
        const restoredScreenStates = resumeState.screenStates || nextScreenStates
        const restoredActiveState =
          restoredScreenStates[resumeState.activeScreenId]
        setScreenStates(restoredScreenStates)
        setActiveScreenId(resumeState.activeScreenId)
        setGrid(cloneGrid(resumeState.grid))
        setRocks(cloneRocks(resumeState.rocks || []))
        setPlayerPos({ ...resumeState.playerPos })
        setGridSize(
          restoredActiveState?.gridSize || {
            w: resumeState.grid[0]?.length || 8,
            h: resumeState.grid.length || 8,
          },
        )
        setRocksSolved(resumeState.rocksSolved || 0)
        setMoves(resumeState.moves || 0)
        setLives(resumeState.lives ?? initialLives)
        setCollectedPrizeIds(new Set(resumeState.collectedPrizeIds || []))
        setClearedObjectKeys(new Set(resumeState.clearedObjectKeys || []))
        setSuccessfulObjectKeys(new Set(resumeState.successfulObjectKeys || []))
        if (resumeState.pendingOutcome) {
          setPendingObjectResult({
            key: resumeState.pendingObjectKey,
            victory: resumeState.pendingVictory,
            removeOnSuccess: resumeState.pendingRemoveOnSuccess !== false,
            outcome: resumeState.pendingOutcome,
          })
        }
        setDeadlockedRockIds(
          detectDeadlockedRocks(resumeState.grid, resumeState.rocks || []),
        )
        setMaxMoves(encounter.settings.maxMoves || null)
        setGameStarted(true)
        setGameInitialized(true)
        return
      }

      const startScreenId =
        encounter.settings.startScreen &&
        nextScreenStates[encounter.settings.startScreen]
          ? encounter.settings.startScreen
          : screenConfigs[0]?.id || 'main'
      const startScreen = nextScreenStates[startScreenId]

      setScreenStates(nextScreenStates)
      setActiveScreenId(startScreenId)
      setGrid(startScreen?.grid || [])
      setRocks(startScreen?.rocks || [])
      setPlayerPos({ ...encounter.settings.playerStart })
      setGridSize(startScreen?.gridSize || { w: 8, h: 8 })
      setDeadlockedRockIds(
        detectDeadlockedRocks(startScreen?.grid || [], startScreen?.rocks || []),
      )

      if (encounter.settings.maxMoves) {
        setMaxMoves(encounter.settings.maxMoves)
      } else {
        setMaxMoves(null)
      }
      setGameStarted(true)
      setGameInitialized(true)
    } finally {
      initializingRef.current = false
    }
  }, [encounter, initialLives, screenConfigs, start])

  useEffect(() => {
    if (!gameStarted) initGame()
  }, [gameStarted, initGame])

  // Timer
  useEffect(() => {
    if (!gameStarted || gameEnded || timeLeft <= 0) return
    const timer = setInterval(() => {
      setTimeLeft((p) => {
        if (p <= 1) {
          setGameEnded(true)
          setResult({ success: false, message: 'Time up!' })
          return 0
        }
        return p - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [gameStarted, gameEnded, timeLeft])

  const handleWin = async (prizeIds = collectedPrizeIds) => {
    playSfx('good')
    setGameEnded(true)
    const res = await completeGame(
      encounter.id,
      true,
      undefined,
      undefined,
      undefined,
      Array.from(prizeIds),
      undefined,
      { kind: 'rock-push', moves: [...moveProofRef.current] },
    )

    completionInvalidatesRef.current = res.invalidates
    setResult({
      success: res.success,
      message: res.success
        ? cashOutPot === null ? 'Level Complete!' : prizeIds.size ? 'Prizes banked!' : 'Left the tournament.'
        : res.error || 'Unable to finish this level.',
      rewards: res.summary,
    })
  }

  const handleLoss = async (message = 'Max moves exceeded!') => {
    playSfx('bad')
    setGameEnded(true)
    // Submit loss to clean up server state
    const completion = await completeGame(encounter.id, false)
    completionInvalidatesRef.current = completion.invalidates

    setResult({
      success: false,
      message,
      rewards: undefined, // No rewards on loss
    })
  }

  const saveGridObjectResume = (
    interaction: {
      key: string
      victory: GridObjectVictoryMode
      removeOnSuccess: boolean
    },
    overrides: Partial<
      Pick<
        GridObjectResumeState,
        | 'activeScreenId'
        | 'grid'
        | 'rocks'
        | 'playerPos'
        | 'rocksSolved'
        | 'moves'
        | 'collectedPrizeIds'
        | 'clearedObjectKeys'
        | 'successfulObjectKeys'
        | 'screenStates'
      >
    > = {},
  ) => {
    if (typeof window === 'undefined') return
    const resumeActiveScreenId = overrides.activeScreenId || activeScreenId
    const activeState: ScreenRuntimeState = {
      id: resumeActiveScreenId,
      grid: cloneGrid(overrides.grid || grid),
      rocks: cloneRocks(overrides.rocks || rocks),
      rocksSolved: overrides.rocksSolved ?? rocksSolved,
      gridSize: { ...gridSize },
    }
    const resume: GridObjectResumeState = {
      moveProof: [...moveProofRef.current],
      encounterId: encounter.id,
      activeScreenId: resumeActiveScreenId,
      grid: cloneGrid(overrides.grid || grid),
      rocks: cloneRocks(overrides.rocks || rocks),
      playerPos: { ...(overrides.playerPos || playerPos) },
      rocksSolved: overrides.rocksSolved ?? rocksSolved,
      moves: overrides.moves ?? moves,
      lives: lives ?? undefined,
      collectedPrizeIds:
        overrides.collectedPrizeIds || Array.from(collectedPrizeIds),
      clearedObjectKeys:
        overrides.clearedObjectKeys || Array.from(clearedObjectKeys),
      successfulObjectKeys:
        overrides.successfulObjectKeys || Array.from(successfulObjectKeys),
      pendingObjectKey: interaction.key,
      pendingVictory: interaction.victory,
      pendingRemoveOnSuccess: interaction.removeOnSuccess,
      pendingFacing: facing,
      screenStates: {
        ...cloneScreenStates(overrides.screenStates || screenStates),
        [resumeActiveScreenId]: activeState,
      },
    }
    window.sessionStorage.setItem(
      `grid-puzzle-resume:${encounter.id}`,
      JSON.stringify(resume),
    )
  }

  const launchGridObjectInteraction = async (
    interaction: GridObjectInteraction,
    overrides: Parameters<typeof saveGridObjectResume>[1] = {},
    consumedPokemonIds: string[] = [],
  ) => {
    saveGridObjectResume(interaction, overrides)
    const returnTo = `/game/games/grid-puzzle?gridReturn=1&gameId=${encodeURIComponent(encounter.id)}`
    try {
      const prepared = await prepareGridAdventureInteraction(
        encounter.id,
        interaction.targetId,
        interaction.key,
        interaction.type,
      )
      if (!prepared.success) {
        window.sessionStorage.removeItem(`grid-puzzle-resume:${encounter.id}`)
        setResult({
          success: false,
          message: prepared.error || 'The Grid Adventure could not be restored.',
        })
        return
      }

      if (interaction.type === 'battle') {
        const result = await startBattle(interaction.targetId, consumedPokemonIds, {
          gridAdventureObjectKey: interaction.key,
        })
        if (!result.success) {
          window.sessionStorage.removeItem(`grid-puzzle-resume:${encounter.id}`)
          setResult({
            success: false,
            message: result.error || 'Battle could not start.',
          })
          return
        }
        router.push(
          `/game/battles/encounter?returnTo=${encodeURIComponent(returnTo)}`,
        )
        return
      }

      if (interaction.type === 'minigame') {
        const result = await startGame(
          interaction.targetId,
          false,
          consumedPokemonIds,
          interaction.key,
        )
        if (!result.success) {
          window.sessionStorage.removeItem(`grid-puzzle-resume:${encounter.id}`)
          setResult({
            success: false,
            message: result.error || 'The mining game could not start.',
          })
          return
        }
        const activityRoute = getGridActivityRouteForId(interaction.targetId)
        if (!activityRoute) {
          window.sessionStorage.removeItem(`grid-puzzle-resume:${encounter.id}`)
          setResult({ success: false, message: 'This mini-game is unavailable.' })
          return
        }
        router.push(activityRoute)
        return
      }

      if (interaction.type === 'field-research') {
        const result = await startFieldResearch(
          interaction.targetId,
          false,
          interaction.key,
          consumedPokemonIds,
        )
        if (!result.success) {
          window.sessionStorage.removeItem(`grid-puzzle-resume:${encounter.id}`)
          setResult({
            success: false,
            message: result.error || 'Field Research could not start.',
          })
          return
        }
        const activityRoute = getGridActivityRouteForId(interaction.targetId)
        if (!activityRoute) {
          window.sessionStorage.removeItem(`grid-puzzle-resume:${encounter.id}`)
          setResult({ success: false, message: 'This field survey is unavailable.' })
          return
        }
        router.push(activityRoute)
        return
      }

      const result = await startEncounter(interaction.targetId, consumedPokemonIds, {
        gridAdventureObjectKey: interaction.key,
      })
      if (!result?.success) {
        window.sessionStorage.removeItem(`grid-puzzle-resume:${encounter.id}`)
        setResult({ success: false, message: 'Encounter could not start.' })
        return
      }
      router.push(
        `/game/locations/encounter?returnTo=${encodeURIComponent(returnTo)}`,
      )
    } catch (error) {
      window.sessionStorage.removeItem(`grid-puzzle-resume:${encounter.id}`)
      setResult({
        success: false,
        message:
          error instanceof Error ? error.message : 'Object interaction failed.',
      })
    }
  }

  const interactWithGridObject = () => {
    if (gameEnded || slidingRef.current) return
    const interaction = getGridObjectInteractionAhead()
    if (!interaction) return
    if (!interaction.canInteract) {
      setGridObjectEligibilityMessage('Meet the entry criteria shown below to use this object.')
      return
    }
    setGridObjectEligibilityMessage(null)
    if (interaction.consumedPokemonCount > 0) {
      setPendingPokemonSelection({ interaction, selectedPokemonIds: [] })
      return
    }
    playSfx('select')
    void launchGridObjectInteraction(interaction)
  }

  const toggleGridPokemonSelection = (pokemonId: string) => {
    setPendingPokemonSelection((current) => {
      if (!current) return current
      const selected = current.selectedPokemonIds
      if (selected.includes(pokemonId)) {
        return {
          ...current,
          selectedPokemonIds: selected.filter((id) => id !== pokemonId),
        }
      }
      if (selected.length >= current.interaction.consumedPokemonCount) {
        return current
      }
      return {
        ...current,
        selectedPokemonIds: [...selected, pokemonId],
      }
    })
  }

  const confirmGridPokemonSelection = () => {
    if (
      !pendingPokemonSelection ||
      pendingPokemonSelection.selectedPokemonIds.length !==
        pendingPokemonSelection.interaction.consumedPokemonCount
    ) {
      return
    }
    const { interaction, selectedPokemonIds } = pendingPokemonSelection
    confirmPermanentLoss(selectedPokemonIds, interaction.eligiblePokemon, () => {
      setPendingPokemonSelection(null)
      void launchGridObjectInteraction(interaction, {}, selectedPokemonIds)
    })
  }

  useEffect(() => {
    if (!gameStarted || !pendingObjectResult || gameEnded) return
    const pending = pendingObjectResult
    if (handledGridObjectResultRef.current === pending) return
    handledGridObjectResultRef.current = pending
    setPendingObjectResult(null)
    if (pending.outcome !== 'won') {
      if (lives !== null) {
        const remainingLives = Math.max(0, lives - 1)
        setLives(remainingLives)
        playSfx('bad')
        if (remainingLives === 0) void handleLoss(encounter.settings.orderedBattleCashOut ? 'Battle lost. The prize pot is forfeited.' : 'Out of lives!')
      }
      return
    }
    if (pending.victory === 'win') {
      void handleWin()
      return
    }
    playSfx('good')
    const nextSuccessfulObjects = new Set(successfulObjectKeys)
    nextSuccessfulObjects.add(pending.key)
    setSuccessfulObjectKeys(nextSuccessfulObjects)
    if (pending.removeOnSuccess) setClearedObjectKeys((current) => {
      const next = new Set(current)
      next.add(pending.key)
      return next
    })
    if (
      requiredActivitySuccesses !== null &&
      nextSuccessfulObjects.size >= requiredActivitySuccesses
    ) {
      void handleWin()
    }
  }, [
    encounter.settings.orderedBattleCashOut,
    gameEnded,
    gameStarted,
    handleLoss,
    handleWin,
    lives,
    pendingObjectResult,
    playSfx,
    requiredActivitySuccesses,
    successfulObjectKeys,
  ])

  const signalBlocked = (dx: number, dy: number) => {
    if (blockedTimerRef.current) clearTimeout(blockedTimerRef.current)
    setBlockedOffset({ x: dx * 8, y: dy * 8 })
    blockedTimerRef.current = setTimeout(() => setBlockedOffset(null), 90)
  }

  const revealAuthoredBarrier = (position: Position) => {
    if (!encounter.settings.invisibleMaze) return
    const isAuthoredBarrier = (activeScreenConfig?.barriers || []).some(
      (barrier) => isSamePosition(barrier, position),
    )
    if (!isAuthoredBarrier) return

    setRevealedBarrierKeys((current) => {
      const next = new Set(current)
      next.add(`${activeScreenId}:${getRockPushPositionKey(position)}`)
      return next
    })
  }

  const lockSlidingInput = (durationMs: number) => {
    if (slideTimerRef.current) clearTimeout(slideTimerRef.current)
    slidingRef.current = true
    setIsSliding(true)
    slideTimerRef.current = setTimeout(() => {
      slidingRef.current = false
      setIsSliding(false)
    }, durationMs)
  }

  const setMoveDurations = ({
    playerFrom,
    playerTo,
    rockId,
    rockFrom,
    rockTo,
  }: {
    playerFrom: Position
    playerTo: Position
    rockId?: string
    rockFrom?: Position
    rockTo?: Position
  }) => {
    const playerDuration = getSlideDuration(playerFrom, playerTo)
    const rockDuration =
      rockFrom && rockTo ? getSlideDuration(rockFrom, rockTo) : 0
    const maxDuration = Math.max(playerDuration, rockDuration)

    setMovementDurations({
      player: playerDuration,
      rocks: rockId && rockDuration ? { [rockId]: rockDuration } : {},
    })
    lockSlidingInput(maxDuration)
    return maxDuration
  }

  const saveSnapshot = (dx: number, dy: number) => {
    const proofLength = moveProofRef.current.length
    moveProofRef.current.push(dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'up' : 'down')
    setHistory((prev) => [
      ...prev.slice(-59),
      {
        proofLength,
        activeScreenId,
        screenStates: {
          ...cloneScreenStates(screenStates),
          [activeScreenId]: {
            id: activeScreenId,
            grid: cloneGrid(grid),
            rocks: cloneRocks(rocks),
            rocksSolved,
            gridSize: { ...gridSize },
          },
        },
        grid: cloneGrid(grid),
        rocks: cloneRocks(rocks),
        playerPos: { ...playerPos },
        rocksSolved,
        moves,
        collectedPrizeIds: Array.from(collectedPrizeIds),
        clearedObjectKeys: Array.from(clearedObjectKeys),
        successfulObjectKeys: Array.from(successfulObjectKeys),
      },
    ])
  }

  const getCollectedPrizeIdsAfterMove = (
    positions: Position | Position[],
    screenId = activeScreenId,
    baseCollected = collectedPrizeIds,
  ) => {
    const nextCollected = new Set(baseCollected)
    const path = Array.isArray(positions) ? positions : [positions]
    const screen = screenConfigs.find((entry) => entry.id === screenId)
    const screenPrizes = screen?.prizes || []

    for (const position of path) {
      const prizeIndex = screenPrizes.findIndex((prize, index) => {
        const prizeId = hasAuthoredScreens
          ? getRockPushScopedPrizeId(prize, index, screenId)
          : getRockPushPrizeId(prize, index)
        return !nextCollected.has(prizeId) && isSamePosition(prize, position)
      })

      if (prizeIndex !== -1) {
        const prize = screenPrizes[prizeIndex]
        nextCollected.add(
          hasAuthoredScreens
            ? getRockPushScopedPrizeId(prize, prizeIndex, screenId)
            : getRockPushPrizeId(prize, prizeIndex),
        )
      }
    }

    return nextCollected
  }

  const isBlockedForPlayer = (position: Position, rockList = rocks) =>
    position.x < 0 ||
    position.x >= gridSize.w ||
    position.y < 0 ||
    position.y >= gridSize.h ||
    (grid[position.y][position.x] === 'wall' &&
      !wallPassageKeys.has(getRockPushPositionKey(position))) ||
    grid[position.y][position.x] === 'hole' ||
    isBlockingGridObject(position) ||
    rockList.some((rock) => isSamePosition(rock, position))

  const isBlockedCellForPlayer = (position: Position) =>
    position.x < 0 ||
    position.x >= gridSize.w ||
    position.y < 0 ||
    position.y >= gridSize.h ||
    (grid[position.y][position.x] === 'wall' &&
      !wallPassageKeys.has(getRockPushPositionKey(position))) ||
    grid[position.y][position.x] === 'hole' ||
    isBlockingGridObject(position)

  const isBlockedForRock = (
    position: Position,
    ignoredRockId: string,
    rockList = rocks,
  ) =>
    position.x < 0 ||
    position.x >= gridSize.w ||
    position.y < 0 ||
    position.y >= gridSize.h ||
    grid[position.y][position.x] === 'wall' ||
    wallPassageKeys.has(getRockPushPositionKey(position)) ||
    (Boolean(pushablePokemonFormId) && grid[position.y][position.x] === 'hole') ||
    isBlockingGridObject(position) ||
    rockList.some(
      (rock) => rock.id !== ignoredRockId && isSamePosition(rock, position),
    )

  const getPlayerSlide = (
    start: Position,
    dx: number,
    dy: number,
    rockList = rocks,
  ): SlideResult => {
    const path: Position[] = [start]
    let current = start

    while (grid[current.y]?.[current.x] === 'ice') {
      const next = { x: current.x + dx, y: current.y + dy }
      if (isBlockedForPlayer(next, rockList)) {
        return { position: current, path }
      }

      path.push(next)
      current = next
      if (grid[current.y]?.[current.x] !== 'ice') break
    }

    return { position: current, path }
  }

  const getRockSlide = (
    start: Position,
    dx: number,
    dy: number,
    ignoredRockId: string,
    rockList = rocks,
  ): SlideResult => {
    const path: Position[] = [start]
    let current = start

    while (grid[current.y]?.[current.x] === 'ice') {
      const next = { x: current.x + dx, y: current.y + dy }
      if (isBlockedForRock(next, ignoredRockId, rockList)) {
        return { position: current, path }
      }

      path.push(next)
      current = next
      if (grid[current.y]?.[current.x] !== 'ice') break
    }

    return { position: current, path }
  }

  const applyCollectedPrizeIds = (nextCollected: Set<string>) => {
    if (nextCollected.size > collectedPrizeIds.size) {
      playSfx('select')
    }
    setCollectedPrizeIds(nextCollected)
  }

  const getScopedPrizeId = (
    prize: (typeof prizes)[number],
    index: number,
    screenId = activeScreenId,
  ) =>
    hasAuthoredScreens
      ? getRockPushScopedPrizeId(prize, index, screenId)
      : getRockPushPrizeId(prize, index)

  const isWinTile = (position: Position, screenId = activeScreenId) => {
    const screen = screenConfigs.find((entry) => entry.id === screenId)
    return (screen?.winTiles || []).some((tile) =>
      !tile.wallSide && isSamePosition(tile, position),
    )
  }

  const pathTouchesWinTile = (path: Position[], screenId = activeScreenId) =>
    path.some((position) => isWinTile(position, screenId))

  const getSolvedRockTotal = (
    nextScreenStates = screenStates,
    nextActiveSolved = rocksSolved,
    nextActiveScreenId = activeScreenId,
  ) =>
    Object.entries(nextScreenStates).reduce(
      (sum, [screenId, state]) =>
        sum +
        (screenId === nextActiveScreenId
          ? nextActiveSolved
          : state.rocksSolved),
      0,
    )

  const getTeleportTarget = (
    position: Position,
    rockList = rocks,
    originGrid = grid,
    originScreenId = activeScreenId,
    wallSide?: 'left' | 'right',
  ) => {
    const screen = screenConfigs.find((entry) => entry.id === originScreenId)
    const teleporter = (screen?.teleporters || []).find((entry) =>
      entry.wallSide === wallSide && isSamePosition(entry, position),
    )
    if (!teleporter) return null

    const targetScreenId = teleporter.target.screen || originScreenId
    const targetState =
      targetScreenId === originScreenId
        ? {
            id: originScreenId,
            grid: originGrid,
            rocks: rockList,
            rocksSolved,
            gridSize,
          }
        : screenStates[targetScreenId]
    if (!targetState) return null

    const targetPosition = { x: teleporter.target.x, y: teleporter.target.y }
    const targetCell = targetState.grid[targetPosition.y]?.[targetPosition.x]
    const targetBlocked =
      !targetCell ||
      targetCell === 'wall' ||
      targetCell === 'hole' ||
      isBlockingGridObject(targetPosition, targetScreenId) ||
      targetState.rocks.some((rock) => isSamePosition(rock, targetPosition))

    if (targetBlocked) return null
    return { screenId: targetScreenId, position: targetPosition }
  }

  const applyTeleport = (
    target: { screenId: string; position: Position },
    originState: ScreenRuntimeState,
    prizeIds: Set<string>,
  ) => {
    const nextScreenStates = {
      ...screenStates,
      [activeScreenId]: {
        ...originState,
        grid: cloneGrid(originState.grid),
        rocks: cloneRocks(originState.rocks),
      },
    }
    const targetState =
      target.screenId === activeScreenId
        ? originState
        : nextScreenStates[target.screenId]
    if (!targetState) return

    setScreenStates(nextScreenStates)
    setActiveScreenId(target.screenId)
    setGrid(cloneGrid(targetState.grid))
    setRocks(cloneRocks(targetState.rocks))
    setRocksSolved(targetState.rocksSolved)
    setGridSize({ ...targetState.gridSize })
    setPlayerPos({ ...target.position })
    setMovementDurations({
      player: defaultMoveDurationMs,
      rocks: {},
    })
    setDeadlockedRockIds(
      detectDeadlockedRocks(targetState.grid, targetState.rocks),
    )

    const targetCollected = getCollectedPrizeIdsAfterMove(
      target.position,
      target.screenId,
      prizeIds,
    )
    applyCollectedPrizeIds(targetCollected)

    if (isWinTile(target.position, target.screenId)) {
      setTimeout(() => handleWin(targetCollected), defaultMoveDurationMs)
      return
    }

  }

  const undoMove = () => {
    if (gameEnded || isSliding || history.length === 0) return
    const snapshot = history[history.length - 1]
    moveProofRef.current = moveProofRef.current.slice(0, snapshot.proofLength)
    playSfx('select')
    setHistory((prev) => prev.slice(0, -1))
    setActiveScreenId(snapshot.activeScreenId)
    setScreenStates(cloneScreenStates(snapshot.screenStates))
    setGrid(cloneGrid(snapshot.grid))
    setRocks(cloneRocks(snapshot.rocks))
    setPlayerPos({ ...snapshot.playerPos })
    setRocksSolved(snapshot.rocksSolved)
    setMoves(snapshot.moves)
    setGridSize(
      snapshot.screenStates[snapshot.activeScreenId]?.gridSize || gridSize,
    )
    setFallingRock(null)
    setBlockedOffset(null)
    setPushedRockId(null)
    setMovementDurations({
      player: defaultMoveDurationMs,
      rocks: {},
    })
    setCollectedPrizeIds(new Set(snapshot.collectedPrizeIds))
    setClearedObjectKeys(new Set(snapshot.clearedObjectKeys))
    setSuccessfulObjectKeys(new Set(snapshot.successfulObjectKeys))
    setDeadlockedRockIds(detectDeadlockedRocks(snapshot.grid, snapshot.rocks))
  }

  const move = async (dx: number, dy: number) => {
    if (gameEnded || slidingRef.current) return
    if (maxMoves && moves >= maxMoves) {
      await handleLoss()
      return
    }

    // Update facing
    if (dy < 0) setFacing('up')
    else if (dy > 0) setFacing('down')
    else if (dx < 0) setFacing('left')
    else if (dx > 0) setFacing('right')

    const nextPlayerPos = { x: playerPos.x + dx, y: playerPos.y + dy }

    const sidePassage = activeScreenConfig && getRockPushSidePassage(activeScreenConfig, playerPos, dx, dy, gridSize.w)
    if (sidePassage) {
      const target = sidePassage.kind === 'teleporter'
        ? getTeleportTarget(playerPos, rocks, grid, activeScreenId, sidePassage.exit.wallSide)
        : null
      if (sidePassage.kind === 'teleporter' && !target) {
        signalBlocked(dx, dy)
        return
      }
      saveSnapshot(dx, dy)
      setMoves(moves + 1)
      setBlockedOffset(null)
      lockSlidingInput(defaultMoveDurationMs)
      if (sidePassage.kind === 'goal') {
        void handleWin()
      } else if (target) {
        applyTeleport(target, { id: activeScreenId, grid, rocks, rocksSolved, gridSize }, collectedPrizeIds)
      }
      return
    }

    if (isBlockedCellForPlayer(nextPlayerPos)) {
      revealAuthoredBarrier(nextPlayerPos)
      signalBlocked(dx, dy)
      return
    }

    const rockIndex = rocks.findIndex((r) => isSamePosition(r, nextPlayerPos))

    if (rockIndex !== -1) {
      const rock = rocks[rockIndex]
      const initialRockPos = { x: rock.x + dx, y: rock.y + dy }

      if (isBlockedForRock(initialRockPos, rock.id)) {
        signalBlocked(dx, dy)
        return
      }

      const rockSlide = getRockSlide(initialRockPos, dx, dy, rock.id)
      setBlockedOffset(null)
      saveSnapshot(dx, dy)
      setPushedRockId(rock.id)
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current)
      pushTimerRef.current = setTimeout(() => setPushedRockId(null), 160)

      if (grid[rockSlide.position.y][rockSlide.position.x] === 'hole') {
        playSfx('good')
        const movingRocks = [...rocks]
        movingRocks[rockIndex] = {
          ...rock,
          ...rockSlide.position,
        }
        setRocks(movingRocks)

        // Move player
        const playerSlide = getPlayerSlide(nextPlayerPos, dx, dy, movingRocks)
        const movedPlayerPos = playerSlide.position
        const moveDuration = setMoveDurations({
          playerFrom: playerPos,
          playerTo: movedPlayerPos,
          rockId: rock.id,
          rockFrom: rock,
          rockTo: rockSlide.position,
        })
        const nextCollectedPrizeIds = getCollectedPrizeIdsAfterMove(
          playerSlide.path,
        )
        const winsByTile = pathTouchesWinTile(playerSlide.path)
        setPlayerPos(movedPlayerPos)
        applyCollectedPrizeIds(nextCollectedPrizeIds)
        const nextMoves = moves + 1
        setMoves(nextMoves)

        if (winsByTile) {
          setTimeout(() => handleWin(nextCollectedPrizeIds), moveDuration)
          return
        }

        setTimeout(() => {
          setFallingRock({ ...rock, ...rockSlide.position })
          setTimeout(() => setFallingRock(null), 240)
          const newRocks = [...rocks]
          newRocks.splice(rockIndex, 1) // Remove rock
          setRocks(newRocks)

          // Update Wins
          const newSolved = rocksSolved + 1
          setRocksSolved(newSolved)

          // Return the solved hole to the set's normal floor tile.
          const newGrid = grid.map((row) => [...row])
          newGrid[rockSlide.position.y][rockSlide.position.x] = 'empty'
          setGrid(newGrid)
          setDeadlockedRockIds(detectDeadlockedRocks(newGrid, newRocks))
          const nextScreenStates = {
            ...screenStates,
            [activeScreenId]: {
              id: activeScreenId,
              grid: newGrid,
              rocks: newRocks,
              rocksSolved: newSolved,
              gridSize,
            },
          }

          if (maxMoves && nextMoves > maxMoves) {
            handleLoss()
            return
          }

          // Check Win
          if (
            totalRocks > 0 &&
            getSolvedRockTotal(nextScreenStates, newSolved) >= totalRocks
          ) {
            handleWin(nextCollectedPrizeIds)
          }
        }, moveDuration)
      } else {
        const newRocks = [...rocks]
        newRocks[rockIndex] = {
          ...rock,
          ...rockSlide.position,
        }
        setRocks(newRocks)
        const playerSlide = getPlayerSlide(nextPlayerPos, dx, dy, newRocks)
        const movedPlayerPos = playerSlide.position
        const moveDuration = setMoveDurations({
          playerFrom: playerPos,
          playerTo: movedPlayerPos,
          rockId: rock.id,
          rockFrom: rock,
          rockTo: rockSlide.position,
        })
        const nextCollectedPrizeIds = getCollectedPrizeIdsAfterMove(
          playerSlide.path,
        )
        const winsByTile = pathTouchesWinTile(playerSlide.path)
        const teleportTarget = getTeleportTarget(movedPlayerPos, newRocks, grid)
        setPlayerPos(movedPlayerPos)
        applyCollectedPrizeIds(nextCollectedPrizeIds)
        setDeadlockedRockIds(detectDeadlockedRocks(grid, newRocks))
        const nextMoves = moves + 1
        setMoves(nextMoves)

        if (winsByTile) {
          setTimeout(() => handleWin(nextCollectedPrizeIds), moveDuration)
          return
        }

        if (maxMoves && nextMoves > maxMoves) {
          setTimeout(() => handleLoss(), moveDuration)
          return
        }

        if (teleportTarget) {
          setTimeout(
            () =>
              applyTeleport(
                teleportTarget,
                {
                  id: activeScreenId,
                  grid,
                  rocks: newRocks,
                  rocksSolved,
                  gridSize,
                },
                nextCollectedPrizeIds,
              ),
            moveDuration,
          )
        }
      }
    } else {
      const playerSlide = getPlayerSlide(nextPlayerPos, dx, dy)
      setBlockedOffset(null)
      saveSnapshot(dx, dy)
      const movedPlayerPos = playerSlide.position
      const moveDuration = setMoveDurations({
        playerFrom: playerPos,
        playerTo: movedPlayerPos,
      })
      const nextCollectedPrizeIds = getCollectedPrizeIdsAfterMove(
        playerSlide.path,
      )
      const winsByTile = pathTouchesWinTile(playerSlide.path)
      const teleportTarget = getTeleportTarget(movedPlayerPos, rocks, grid)
      setPlayerPos(movedPlayerPos)
      applyCollectedPrizeIds(nextCollectedPrizeIds)
      const nextMoves = moves + 1
      setMoves(nextMoves)

      if (winsByTile) {
        setTimeout(() => handleWin(nextCollectedPrizeIds), moveDuration)
        return
      }

      if (maxMoves && nextMoves > maxMoves) {
        setTimeout(() => handleLoss(), moveDuration)
        return
      }

      if (teleportTarget) {
        setTimeout(
          () =>
            applyTeleport(
              teleportTarget,
              {
                id: activeScreenId,
                grid,
                rocks,
                rocksSolved,
                gridSize,
              },
              nextCollectedPrizeIds,
            ),
          moveDuration,
        )
      }
    }
  }

  // Key Listeners
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (pendingPokemonSelection) {
        if (e.key === 'Escape') {
          e.preventDefault()
          setPendingPokemonSelection(null)
        }
        return
      }
      if (['ArrowUp', 'w'].includes(e.key)) {
        e.preventDefault()
        move(0, -1)
      }
      if (['ArrowDown', 's'].includes(e.key)) {
        e.preventDefault()
        move(0, 1)
      }
      if (['ArrowLeft', 'a'].includes(e.key)) {
        e.preventDefault()
        move(-1, 0)
      }
      if (['ArrowRight', 'd'].includes(e.key)) {
        e.preventDefault()
        move(1, 0)
      }
      if (e.key.toLowerCase() === 'z') {
        e.preventDefault()
        undoMove()
      }
      if (e.key.toLowerCase() === 'e') {
        e.preventDefault()
        interactWithGridObject()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    playerPos,
    rocks,
    gameEnded,
    history,
    facing,
    clearedObjectKeys,
    isSliding,
    pendingPokemonSelection,
  ])

  const activeTilePaletteId =
    activeScreenConfig?.tilePaletteId || encounter.settings.tilePaletteId
  const interactionAhead = getGridObjectInteractionAhead()
  const tileSources = resolveGridTileSources(activeTilePaletteId, {
    floor: encounter.settings.floorSprite,
    ice: encounter.settings.iceSprite,
    barrier: encounter.settings.barrierSprite,
    boulder: encounter.settings.boulderSprite,
    hole: encounter.settings.holeSprite,
    goal: encounter.settings.winTileSprite,
    teleporter: encounter.settings.teleporterSprite,
  })
  const {
    floor: floorSprite,
    ice: iceSprite,
    hole: holeSprite,
    goal: winTileSprite,
    teleporter: teleporterSprite,
  } = tileSources
  const boulderSprite =
    encounter.settings.boulderSprite || gridObjects.pushableBoulder.asset.src
  const authoredBarriers = activeScreenConfig?.barriers || []
  const authoredBarrierKeys = new Set(
    authoredBarriers.map(getRockPushPositionKey),
  )
  const obstacleParts = getGridObstacleParts(authoredBarriers)
  const obstacleSources = resolveGridObstacleSources(
    activeTilePaletteId,
    encounter.settings.barrierSprite,
  )
  const backWallSprite = resolveGridBackWallSource(activeTilePaletteId)
  const wallGoalSprite = resolveGridGoalSource(
    activeTilePaletteId,
    'wall',
    activeScreenConfig?.wallGoalSprite || encounter.settings.wallGoalSprite,
  )
  const wallTeleporterSprite =
    resolveGridWallMarkerSource(activeTilePaletteId, 'teleporter') ||
    teleporterSprite
  const wallMarkerVerticalOffset = resolveGridWallMarkerVerticalOffset(activeTilePaletteId)
  const wallMarkerScale = resolveGridWallMarkerScale(activeTilePaletteId)
  const wallMarkerStyle = (y: number) => {
    if (y !== 0 || (wallMarkerVerticalOffset <= 0 && wallMarkerScale === 1)) return undefined
    const transform = [
      wallMarkerVerticalOffset > 0 && `translateY(${wallMarkerVerticalOffset * 100}%)`,
      wallMarkerScale !== 1 && `scale(${wallMarkerScale})`,
    ].filter(Boolean).join(' ')
    return { transform, transformOrigin: 'center' }
  }
  const backWallOnly = isGridBackWallOnly(activeTilePaletteId)
  const cellWidth = `${100 / Math.max(gridSize.w, 1)}%`
  const cellHeight = `${100 / Math.max(gridSize.h, 1)}%`
  const entityStyle = (
    position: Position,
    extraTransform = '',
    transitionDurationMs = defaultMoveDurationMs,
  ) => ({
    width: cellWidth,
    height: cellHeight,
    transform: `translate(${position.x * 100}%, ${position.y * 100}%)${extraTransform}`,
    transitionDuration: `${transitionDurationMs}ms`,
  })
  const isInvisibleAuthoredBarrier = (position: Position) =>
    encounter.settings.invisibleMaze === true &&
    authoredBarrierKeys.has(getRockPushPositionKey(position)) &&
    !revealedBarrierKeys.has(
      `${activeScreenId}:${getRockPushPositionKey(position)}`,
    )
  const isRenderedWall = (x: number, y: number) =>
    grid[y]?.[x] === 'wall' && !authoredBarrierKeys.has(`${x},${y}`)

  if (!gameInitialized) {
    if (!initializationError) return <GameLoadingState label="Loading Grid Adventure" fullscreen />
    return (
      <div className="grid min-h-dvh place-items-center bg-game-night-canvas p-6 text-game-cream">
        <div className="flex max-w-sm flex-col items-center gap-4 text-center">
          <p role="alert">{initializationError}</p>
          <Button onClick={() => void initGame()}>Try again</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-dvh flex flex-col font-sans overflow-hidden game-night bg-game-night-canvas">
      <style jsx global>{`
        @keyframes rock-push-drop {
          0% {
            opacity: 1;
            transform: scale(1) translateY(0);
            filter: brightness(1.2);
          }
          100% {
            opacity: 0;
            transform: scale(0.28) translateY(10%);
            filter: brightness(0.55);
          }
        }

        @keyframes rock-push-warning {
          0%,
          100% {
            opacity: 0.2;
          }
          50% {
            opacity: 0.85;
          }
        }

      `}</style>
      <div className="relative z-10 flex flex-col items-center justify-center min-h-dvh w-full p-4">
        {/* Header Stats / Chips */}
        <div className="absolute inset-x-4 top-4 z-50 flex items-center gap-2 pointer-events-none">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {/* Objective Chip */}
            <div className="flex items-center gap-2 rounded-full border border-game-border bg-game-surface-raised px-3 py-1 text-xs font-bold text-game-ink shadow-sm backdrop-blur-sm">
              {cashOutPot !== null ? (
                <GridPrizePot {...cashOutPot} />
              ) : requiredActivitySuccesses !== null ? (
                <>
                  <Star className="h-3 w-3 fill-game-ochre text-game-ochre" />
                  <span
                    role="img"
                    aria-label={`Activities ${successfulObjectKeys.size} of ${requiredActivitySuccesses}`}
                  >
                    {successfulObjectKeys.size} / {requiredActivitySuccesses}
                  </span>
                </>
              ) : encounter.settings.invisibleMaze ? (
                <>
                  <EyeOff className="h-3 w-3 text-game-ochre" />
                  <span>Find the exit</span>
                </>
              ) : pushablePokemonFormId && screenConfigs.length > 1 ? (
                <>
                  {winTileSprite ? <Image src={winTileSprite} alt="" width={16} height={16} className="object-contain [image-rendering:pixelated]" /> : <CircleDot className="h-3 w-3 text-game-moss" />}
                  <span role="status" aria-label={`Room ${screenConfigs.findIndex(screen => screen.id === activeScreenId) + 1} of ${screenConfigs.length}`}>
                    {screenConfigs.findIndex(screen => screen.id === activeScreenId) + 1} / {screenConfigs.length}
                  </span>
                </>
              ) : totalRocks > 0 ? (
                <>
                  <CircleDot className="h-3 w-3 text-game-moss" />
                  <span>
                    {displayRocksSolved} / {totalRocks}
                  </span>
                </>
              ) : (
                <>
                  <CircleDot className="h-3 w-3 text-game-moss" />
                  <span>Complete the goal</span>
                </>
              )}
            </div>

            {/* Moves Chip */}
            {maxMoves !== null && (
              <div
                className={cn(
                  'flex items-center gap-2 rounded-full border border-game-border bg-game-surface-raised px-3 py-1 text-xs font-bold text-game-ink shadow-sm backdrop-blur-sm transition-colors',
                  moves >= maxMoves * 0.9
                    ? 'border-game-danger/50 bg-game-danger/15'
                    : '',
                )}
              >
                <Footprints
                  className={cn(
                    'w-3 h-3',
                    moves > maxMoves * 0.9
                      ? 'text-game-danger'
                      : 'text-game-moss',
                  )}
                />
                <span>
                  {moves} <span className="text-game-muted">/ {maxMoves}</span>
                </span>
              </div>
            )}
            {lives !== null && (
              <div
                role="status"
                aria-live="polite"
                aria-label={`${lives} of ${initialLives} lives remaining`}
                className="flex shrink-0 items-center gap-1 rounded-full border border-game-border bg-game-surface-raised px-3 py-1 text-xs font-bold text-game-ink shadow-sm backdrop-blur-sm"
              >
                <Heart
                  aria-hidden="true"
                  className="h-3 w-3 fill-current text-game-clay"
                />
                <span>{lives}/{initialLives}</span>
              </div>
            )}
          </div>
          <GameTimer
            className="ml-auto shrink-0"
            timeLeft={timeLeft}
            totalTime={encounter.settings.timeLimit || 120}
          />
        </div>

        {/* Game Board Container */}
        <div className="flex-1 flex items-center justify-center w-full z-40 my-4">
          <PixelGridBoard
            cols={gridSize.w}
            rows={gridSize.h}
            sideWallPaletteId={backWallOnly ? activeTilePaletteId || 'basic-cave' : undefined}
            sideWallEdges={activeScreenConfig?.sideWallEdges ?? encounter.settings.sideWallEdges}
            sideWallPassages={[
              ...winTiles.flatMap((tile) => tile.wallSide && wallGoalSprite ? [{ edge: tile.wallSide, row: tile.y, src: wallGoalSprite, scale: wallMarkerScale }] : []),
              ...teleporters.flatMap((tile) => tile.wallSide && wallTeleporterSprite ? [{ edge: tile.wallSide, row: tile.y, src: wallTeleporterSprite, scale: wallMarkerScale }] : []),
            ]}
            ariaLabel="Rock Push puzzle board"
            className="relative isolate overflow-hidden rounded-md bg-game-night-surface shadow-2xl ring-4 ring-[#081014]/35"
          >
            {grid.map((row, y) =>
              row.map((cell, x) => {
                const hideBarrier = isInvisibleAuthoredBarrier({ x, y })
                const obstaclePart = obstacleParts.get(`${x},${y}`)
                const visibleObstacle = obstaclePart && !hideBarrier
                const visibleWall =
                  cell === 'wall' &&
                  !authoredBarrierKeys.has(`${x},${y}`) &&
                  (!backWallOnly || y === 0)
                const cellFloorSprite = encounter.settings.floorSprite
                  ? floorSprite
                  : resolveGridFloorSource(
                      activeTilePaletteId,
                      x,
                      y,
                      activeScreenConfig?.floorVariation ||
                        encounter.settings.floorVariation || {
                          seed: `${encounter.id}:${activeScreenId}`,
                        },
                    )
                const wallSprite = visibleWall
                  ? backWallOnly
                    ? backWallSprite
                    : resolveGridWallSource(
                        activeTilePaletteId,
                        getGridWallMask(x, y, isRenderedWall),
                      )
                  : undefined
                return (
                  <div
                    key={`${x}-${y}`}
                    className="relative w-full h-full flex items-center justify-center [image-rendering:pixelated] bg-[length:100%_100%]"
                    style={{
                      backgroundImage:
                        visibleWall && wallSprite
                          ? `url('${wallSprite}'), url('${cellFloorSprite}')`
                          : cell === 'ice'
                            ? `url('${iceSprite}')`
                            : cell === 'empty' ||
                                cell === 'wall' ||
                                hideBarrier ||
                                cell === 'hole'
                              ? `url('${cellFloorSprite}')`
                              : undefined,
                    }}
                  >
                    {visibleObstacle && (
                      <div
                        className="pointer-events-none absolute inset-0 z-10 bg-no-repeat [image-rendering:pixelated]"
                        style={{
                          backgroundImage: `url('${
                            obstaclePart.size === 2
                              ? obstacleSources.large
                              : obstacleSources.small
                          }')`,
                          backgroundSize:
                            obstaclePart.size === 2 ? '200% 200%' : '100% 100%',
                          backgroundPosition: `${obstaclePart.offsetX * 100}% ${
                            obstaclePart.offsetY * 100
                          }%`,
                        }}
                        aria-hidden="true"
                      />
                    )}
                    {cell === 'hole' && (
                      <div className="absolute inset-[12%]">
                        {holeSprite ? (
                          <Image
                            src={holeSprite}
                            alt=""
                            fill
                            sizes="64px"
                            className="object-contain [image-rendering:pixelated]"
                          />
                        ) : (
                          <div className="h-full w-full rounded-full border-2 border-[#081014]/30 bg-[#081014]/70 shadow-[inset_0_0_10px_rgba(0,0,0,0.9)]" />
                        )}
                      </div>
                    )}
                  </div>
                )
              }),
            )}

            <div className="pointer-events-none absolute inset-0 z-20">
              {winTiles.map((tile, index) => {
                if (tile.wallSide) return null
                const goalSprite = tile.y === 0 ? wallGoalSprite : winTileSprite
                if (!goalSprite) return null
                return (
                  <div
                    key={`win:${activeScreenId}:${index}:${getRockPushPositionKey(tile)}`}
                    className="absolute z-0 p-[0.12rem]"
                    style={entityStyle(tile)}
                    aria-hidden="true"
                  >
                    <div
                      className="relative h-full w-full"
                      style={wallMarkerStyle(tile.y)}
                    >
                      <Image
                        src={goalSprite}
                        alt=""
                        fill
                        sizes="64px"
                        className="object-contain [image-rendering:pixelated]"
                      />
                    </div>
                  </div>
                )
              })}

              {teleporters.filter((teleporter) => !teleporter.wallSide).map((teleporter) => (
                <div
                  key={`teleporter:${activeScreenId}:${teleporter.id}`}
                  className="absolute z-0 p-[0.12rem]"
                  style={entityStyle(teleporter)}
                  aria-hidden="true"
                >
                  <div
                    className="relative h-full w-full"
                    style={wallMarkerStyle(teleporter.y)}
                  >
                    <Image
                      src={teleporter.y === 0 ? wallTeleporterSprite : teleporterSprite}
                      alt=""
                      fill
                      sizes="64px"
                      className="object-contain [image-rendering:pixelated]"
                    />
                  </div>
                </div>
              ))}

              {prizes.map((prize, index) => {
                const prizeId = getScopedPrizeId(prize, index)
                if (collectedPrizeIds.has(prizeId)) return null

                return (
                  <div
                    key={`${prizeId}:${getRockPushPositionKey(prize)}`}
                    className="absolute z-10 p-[0.08rem]"
                    style={entityStyle(prize)}
                    aria-hidden="true"
                  >
                    <div className="relative h-full w-full">
                      <EndlessCollectibleSprite
                        reward={getRockPushPrizeReward(prize)}
                        size={52}
                      />
                    </div>
                  </div>
                )
              })}

              {objects.map((placement, index) => {
                const definition = getGridObjectDefinition(
                  gridObjects as GridObjectLibrary,
                  placement.objectId,
                )
                if (!definition) return null
                const objectKey = getGridObjectKey(placement, index)
                if (clearedObjectKeys.has(objectKey)) return null
                const spriteId =
                  placement.overworldSpriteId ||
                  getTrainerOverworldSpriteId(placement.trainerClassId) ||
                  definition.overworldSpriteId
                const sprite = spriteId
                  ? getGridOverworldSpriteAppearance(spriteId)
                  : null
                return (
                  <div
                    key={`object:${objectKey}`}
                    className="absolute z-10 p-[0.12rem]"
                    style={{
                      left: `${(placement.x * 100) / Math.max(gridSize.w, 1)}%`,
                      top: `${(placement.y * 100) / Math.max(gridSize.h, 1)}%`,
                      width: `${(definition.size.cols * 100) / Math.max(gridSize.w, 1)}%`,
                      height: `${(definition.size.rows * 100) / Math.max(gridSize.h, 1)}%`,
                    }}
                  >
                    <div className="relative flex h-full w-full items-center justify-center">
                      {placement.pokemonAppearance ? (
                        <GridPokemonSprite
                          {...placement.pokemonAppearance}
                          spriteId={placement.overworldSpriteId}
                          alt={definition.name}
                          className="h-full origin-bottom drop-shadow-lg [image-rendering:pixelated]"
                          style={{
                            width: `${Math.min(100, (sprite?.frameAspect ?? 1) * 100)}%`,
                            transform: placement.overworldSpriteScale
                              ? `scale(${placement.overworldSpriteScale})`
                              : undefined,
                          }}
                        />
                      ) : sprite ? (
                        <div
                          role="img"
                          aria-label={definition.name}
                          className="h-full origin-bottom bg-no-repeat drop-shadow-lg [image-rendering:pixelated]"
                          style={{
                            width: `${Math.min(100, sprite.frameAspect * 100)}%`,
                            backgroundImage: `url('${sprite.src}')`,
                            backgroundSize: sprite.backgroundSize,
                            backgroundPosition: sprite.backgroundPosition,
                            transform: placement.overworldSpriteScale
                              ? `scale(${placement.overworldSpriteScale})`
                              : undefined,
                          }}
                        />
                      ) : (
                        <Image
                          src={definition.asset.src}
                          alt={definition.name}
                          fill
                          sizes="128px"
                          className="object-contain drop-shadow-lg [image-rendering:pixelated]"
                        />
                      )}
                    </div>
                  </div>
                )
              })}

              {rocks.map((rock) => {
                // Parking a Pokémon in a corner may be the intended solution.
                const isDeadlocked = !pushablePokemonFormId && deadlockedRockIds.has(rock.id)
                return (
                  <div
                    key={rock.id}
                    className={cn(
                      'absolute transition-transform duration-150 ease-out',
                      pushablePokemonFormId ? 'p-[0.03rem]' : 'p-[0.22rem]',
                    )}
                    style={entityStyle(
                      rock,
                      '',
                      movementDurations.rocks[rock.id] || defaultMoveDurationMs,
                    )}
                  >
                    <div className="absolute inset-[18%] translate-y-[12%] rounded-full bg-[#081014]/30 blur-[3px]" />
                    <div
                      className={cn(
                        'relative h-full w-full transition-transform duration-150',
                        pushedRockId === rock.id && 'scale-105',
                      )}
                    >
                      {isDeadlocked && (
                        <div className="absolute inset-0 z-30 rounded-full ring-2 ring-game-danger/90 shadow-[0_0_14px_rgba(154,67,55,0.65)] [animation:rock-push-warning_1.2s_ease-in-out_infinite]" />
                      )}
                      {pushablePokemonFormId ? (
                        <GridPokemonSprite
                          formId={pushablePokemonFormId}
                          alt={pushablePokemonName}
                          className="block h-full w-full origin-bottom scale-125 drop-shadow-sm"
                        />
                      ) : (
                        <Image
                          src={boulderSprite}
                          alt="Boulder"
                          fill
                          sizes="64px"
                          className="object-contain drop-shadow-lg [image-rendering:pixelated]"
                        />
                      )}
                    </div>
                  </div>
                )
              })}

              {fallingRock && (
                <div
                  className="absolute z-20 p-[0.22rem]"
                  style={entityStyle(fallingRock)}
                  aria-hidden="true"
                >
                  <div className="relative h-full w-full [animation:rock-push-drop_240ms_ease-in_forwards]">
                    <Image
                      src={boulderSprite}
                      alt=""
                      fill
                      sizes="64px"
                      className="object-contain [image-rendering:pixelated]"
                    />
                  </div>
                </div>
              )}

              <GridPlayerToken
                key={activeScreenId}
                gender={user?.trainerGender}
                iconId={encounter.settings.playerIconId || user?.icon}
                facing={facing}
                step={moves}
                position={playerPos}
                durationMs={movementDurations.player}
                blockedOffset={blockedOffset}
                className="z-30"
              />
            </div>
          </PixelGridBoard>
        </div>

        {/* Board Actions */}
        <div className="flex w-full max-w-[min(92vw,500px)] flex-none items-center gap-3 z-50 mt-2 mb-12">
          {hasPushableRocks && (
            <Button
              size="icon"
              variant="outline"
              className="h-10 w-10 rounded-full border-game-border bg-game-surface-raised text-game-muted shadow-sm hover:border-game-moss hover:text-game-moss disabled:opacity-35"
              onClick={undoMove}
              disabled={history.length === 0 || gameEnded || isSliding}
              aria-label="Undo move"
              title="Undo move"
            >
              <Undo2 className="w-5 h-5" />
            </Button>
          )}
          {hasPushableRocks && (
            <Button
              size="icon"
              className="h-10 w-10 rounded-full border-2 border-game-charcoal bg-game-charcoal text-game-cream shadow-sm hover:bg-game-charcoal-strong"
              onClick={() => initGame()}
              disabled={isSliding}
              aria-label="Restart puzzle"
              title="Restart puzzle"
            >
              <RefreshCw className="w-5 h-5" />
            </Button>
          )}
          {hasBattleContent && gameStarted && !gameEnded && (
            <div className="ml-auto">
              <GridAdventurePartyManager />
            </div>
          )}
        </div>
        {interactionAhead && !interactionAhead.canInteract && (
          <div
            role="status"
            aria-live="polite"
            className="mb-3 max-w-sm rounded-md border border-game-border bg-game-surface px-3 py-2 text-center text-xs text-game-ink"
          >
            <p className="font-bold text-game-muted">
              {gridObjectEligibilityMessage || 'Entry criteria required'}
            </p>
            <ul className="mt-1 space-y-1">
              {interactionAhead.unmetCriteria.map((condition, index) => {
                const display = mapCriteriaToDisplayItem(condition)
                return (
                  <li key={`${condition.type}-${index}`} className="flex items-center justify-center gap-2">
                    <span className="shrink-0">{display.icon}</span>
                    <span>{display.label}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {/* Mobile Controls */}
        <div className="flex-none max-w-[200px] w-full z-40 mb-8">
          <div className="mb-2 flex justify-center">
            <Button
              size="icon"
              variant="outline"
              className="h-12 w-12 rounded-full border-2 border-game-charcoal bg-game-charcoal text-2xl font-black text-game-cream shadow-sm hover:bg-game-charcoal-strong disabled:opacity-35"
              onClick={interactWithGridObject}
              disabled={
                !interactionAhead ||
                (interactionAhead && !interactionAhead.canInteract) ||
                gameEnded ||
                isSliding
              }
              aria-label={
                interactionAhead
                  ? interactionAhead.canInteract
                    ? `Interact with ${interactionAhead.definition.name}`
                    : `Entry criteria not met for ${interactionAhead.definition.name}`
                  : 'No object in front to interact with'
              }
              title={
                interactionAhead
                  ? interactionAhead.canInteract
                    ? `Interact with ${interactionAhead.definition.name} (E)`
                    : `Entry criteria not met for ${interactionAhead.definition.name}`
                  : 'Face an object to interact (E)'
              }
            >
              A
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2 mx-auto">
            <div />
            <Button
              variant="outline"
              size="lg"
              className="h-16 border border-game-moss bg-game-surface-raised text-game-ink hover:bg-game-moss/10"
              onClick={() => move(0, -1)}
              disabled={isSliding}
              aria-label="Move up"
              title="Move up"
            >
              <ArrowUp />
            </Button>
            <div />
            <Button
              variant="outline"
              size="lg"
              className="h-16 border border-game-moss bg-game-surface-raised text-game-ink hover:bg-game-moss/10"
              onClick={() => move(-1, 0)}
              disabled={isSliding}
              aria-label="Move left"
              title="Move left"
            >
              <ArrowLeft />
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="h-16 border border-game-moss bg-game-surface-raised text-game-ink hover:bg-game-moss/10"
              onClick={() => move(0, 1)}
              disabled={isSliding}
              aria-label="Move down"
              title="Move down"
            >
              <ArrowDown />
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="h-16 border border-game-moss bg-game-surface-raised text-game-ink hover:bg-game-moss/10"
              onClick={() => move(1, 0)}
              disabled={isSliding}
              aria-label="Move right"
              title="Move right"
            >
              <ArrowRight />
            </Button>
          </div>
        </div>
      </div>

      {pendingPokemonSelection && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-game-charcoal/65 p-3 sm:items-center">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="grid-pokemon-selection-title"
            className="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-game-border bg-game-canvas shadow-2xl"
          >
            <header className="border-b border-game-border bg-game-surface px-4 py-3">
              <h2
                id="grid-pokemon-selection-title"
                className="text-sm font-black text-game-ink"
              >
                Select Pokémon to consume
              </h2>
              <p className="mt-1 text-xs text-game-muted">
                These Pokémon will be permanently consumed to start this activity.
              </p>
            </header>
            <div className="overflow-y-auto p-4">
              <PokemonSelectionList
                eligiblePokemon={pendingPokemonSelection.interaction.eligiblePokemon}
                selectedPokemonIds={pendingPokemonSelection.selectedPokemonIds}
                onToggle={toggleGridPokemonSelection}
                totalRequired={pendingPokemonSelection.interaction.consumedPokemonCount}
              />
            </div>
            <footer className="flex items-center justify-end gap-2 border-t border-game-border bg-game-surface px-4 py-3">
              <Button
                variant="outline"
                onClick={() => setPendingPokemonSelection(null)}
              >
                Cancel
              </Button>
              <Button
                className="border border-game-charcoal bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
                onClick={confirmGridPokemonSelection}
                disabled={
                  pendingPokemonSelection.selectedPokemonIds.length !==
                  pendingPokemonSelection.interaction.consumedPokemonCount
                }
              >
                Confirm selection (
                {pendingPokemonSelection.selectedPokemonIds.length}/
                {pendingPokemonSelection.interaction.consumedPokemonCount})
              </Button>
            </footer>
          </section>
        </div>
      )}

      {rarePokemonLossWarning}
      {result && (
        <RewardResultOverlay
          result={result}
          background={encounter.background}
          onClose={() => {
            refreshUser(false, completionInvalidatesRef.current)
            router.push('/game/explore')
          }}
          icon={encounter.icon}
          iconAlt={encounter.name}
          title={result.success ? 'Success' : 'Fail'}
          secondaryAction={
            initialState?.encounter?.isEligibleForReplay ||
            encounter?.isEligibleForReplay ? (
              <Button
                size="lg"
                onClick={async () => {
                  try {
                    const res = await startGame(
                      (initialState?.encounter || encounter).id,
                      true,
                    )
                    if (res?.success) {
                      router.refresh()
                    } else {
                      window.location.href = '/game/explore'
                    }
                  } catch (e) {
                    window.location.href = '/game/explore'
                  }
                }}
                className="w-full"
              >
                Play Again
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  )
}
