'use client'

import type { GameDataKeys } from '@/utilities/requirements/analysis'
import { completeFieldResearch, startFieldResearch, submitFieldResearchAnswer } from '@/app/(frontend)/game/field-research/actions'
import { FieldResearchShinyCatchChoice } from '@/app/(frontend)/game/field-research/shiny-catch-choice'

import { AnimatePresence, motion } from 'framer-motion'
import { Check, Loader2, Timer, Volume2, VolumeX, X } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GameProgressChip } from '@/components/game/shared/game-progress-chip'
import { GameTimer } from '@/components/game/shared/game-timer'
import { RewardResultOverlay } from '@/components/game/shared/RewardResultOverlay'
import { Button } from '@/components/ui/button'
import { ItemSprite } from '@/components/ui/item-sprite'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { Progress } from '@/components/ui/progress'
import { SectionDivider } from '@/components/ui/section-divider'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAudio } from '@/context/AudioContext'
import type { GameItem } from '@/data/games'
import pokemonData from '@/data/pokemon-data'
import { useGameMusic } from '@/hooks/useGameMusic'
import { cn } from '@/lib/utils'
import { getPokemonForm, getPokemonImageUrl } from '@/utilities/pokemon/pokedex'
import { recoverGameAction } from '@/utilities/games/action-recovery'
import {
  completeGame,
  startGame,
  submitGameAnswer,
} from '@/utilities/games/client-action-recovery'

interface CryRecognitionGameProps {
  encounter: GameItem
  initialState?: any
  fieldResearch?: boolean
}

import { useGameActions } from '@/context/UserContext'

export function CryRecognitionGame({
  encounter,
  initialState,
  fieldResearch = false,
}: CryRecognitionGameProps) {
  useGameMusic(encounter)
  const { playSfx, playPokemonCry, isAudioEnabled } = useAudio()
  const router = useRouter()
  const { refreshUser } = useGameActions()
  const startActivity = fieldResearch ? startFieldResearch : startGame
  const completionInvalidatesRef = useRef<GameDataKeys[] | undefined>(undefined)
  const winRateNum =
    typeof encounter.settings.winRate === 'number'
      ? encounter.settings.winRate
      : 5
  const [currentPokemon, setCurrentPokemon] = useState<number | null>(
    initialState?.nextPokemonId || initialState?.currentPokemonId || null,
  )
  const [guess, setGuess] = useState('')
  const [correctCount, setCorrectCount] = useState(initialState?.wins || 0)
  const [timeLeft, setTimeLeft] = useState(
    initialState?.timeLeft ?? (encounter.settings.timeLimit || 60),
  )
  const [gameStarted, setGameStarted] = useState(!!initialState)
  const [gameEnded, setGameEnded] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<any | null>(null)
  const [showCatchChoice, setShowCatchChoice] = useState(false)
  const [fieldAnswerError, setFieldAnswerError] = useState<string>()
  const fieldAttemptInProgressRef = useRef(false)
  const fieldFinishStartedRef = useRef(false)
  const fieldFormId = fieldResearch ? initialState?.roundData?.targetFormId as string | undefined : undefined
  const targetShiny = fieldResearch && initialState?.roundData?.shiny === true
  const [success, setSuccess] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [pokemonPool, setPokemonPool] = useState<number[]>([])
  const [topSpriteVisible, setTopSpriteVisible] = useState(false)
  const [pulseActive, setPulseActive] = useState(false)
  const [answerFeedback, setAnswerFeedback] = useState<
    'correct' | 'incorrect' | null
  >(null)

  // Initialize pokemon pool
  useEffect(() => {
    let pool = encounter.settings.pokemonPool || []
    if (pool.length === 0) {
      pool = pokemonData.map((p) => p.id)
    }
    setPokemonPool(pool)
  }, [encounter.settings.pokemonPool])

  // Start game / Restore Session
  const initGame = useCallback(async () => {
    if (gameStarted) return

    // Start or get existing session
    const result = await startActivity(encounter.id)

    if (!result.success) {
      console.error('Failed to start encounter:', result.error)
      return
    }

    setGameStarted(true)
    setGameEnded(false)
    setCorrectCount(result.wins || 0)

    if (result.nextPokemonId) {
      setCurrentPokemon(result.nextPokemonId)
      // Auto-play cry for new pokemon? Optional.
    }

    if (result.restored && result.expiry) {
      // Calculate remaining time
      const remaining = Math.max(
        0,
        Math.floor((result.expiry - Date.now()) / 1000),
      )
      setTimeLeft(remaining)
      if (remaining <= 0) {
        setGameEnded(true)
        router.push('/game')
      }
    } else {
      setTimeLeft(encounter.settings.timeLimit || 60)
    }

    setGuess('')
    setIsPlaying(false)
    setTopSpriteVisible(false)
    setPulseActive(false)
  }, [encounter.id, encounter.settings.timeLimit, gameStarted, startActivity, router])

  // Auto-start the encounter on mount
  useEffect(() => {
    if (initialState) {
      // Hydrated
    } else if (!gameStarted && pokemonPool.length > 0) {
      initGame()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pokemonPool])

  const finishFieldResearch = useCallback(async (didWin: boolean, message: string) => {
    if (fieldFinishStartedRef.current) return
    fieldFinishStartedRef.current = true
    setGameEnded(true)
    const response = await recoverGameAction(
      () => completeFieldResearch(encounter.id, didWin),
      'Couldn’t confirm the result. Retry to save this same run.',
      (result) => result.error || undefined,
    )
    completionInvalidatesRef.current = response.invalidates
    const accepted = didWin && response.success && response.activitySuccess === true
    setSuccess(accepted)
    setResult({
      success: accepted,
      rewards: response.summary,
      expeditionProgress: response.expeditionProgress,
      shinyCatchFormId: accepted ? response.snapCatch?.formId : undefined,
      message: response.error || message,
    })
  }, [encounter.id])

  useEffect(() => {
    if (!fieldResearch || !initialState?.history?.length) return
    const didWin = initialState.wins >= 1
    void finishFieldResearch(didWin, didWin ? 'Cry identified.' : 'That wasn’t the right Pokémon.')
  }, [fieldResearch, initialState, finishFieldResearch])

  useEffect(() => {
    if (!fieldResearch || !gameStarted || gameEnded || !initialState?.expiry) return
    const checkTime = () => {
      const remaining = Math.max(0, Math.ceil((initialState.expiry - Date.now()) / 1000))
      setTimeLeft(remaining)
      if (!remaining && !fieldAttemptInProgressRef.current) {
        void finishFieldResearch(false, 'Time is up!')
      }
    }
    checkTime()
    const timer = setInterval(checkTime, 250)
    return () => clearInterval(timer)
  }, [fieldResearch, gameStarted, gameEnded, initialState?.expiry, finishFieldResearch])

  // Timer effect for game time limit
  useEffect(() => {
    if (fieldResearch || !gameStarted || gameEnded) return
    const timer = setInterval(() => {
      setTimeLeft((prev: number) => {
        if (prev <= 1) {
          setGameEnded(true)
          setSuccess(false)
          // Record failure on server
          completeGame(encounter.id, false).then(() => {
            setResult({
              success: false,
              message: 'Time is up!',
            })
          })
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [gameStarted, gameEnded, encounter.id, fieldResearch])

  // Play cry (attempt to play local asset, else synth a tone)
  const playCry = useCallback(async () => {
    if (!currentPokemon || isPlaying) return
    if (fieldResearch) {
      if (!isAudioEnabled) return
      playPokemonCry(currentPokemon)
      return
    }

    setIsPlaying(true)
    const id = currentPokemon

    const tryAudioPlay = async (src: string) => {
      try {
        const audio = new Audio(src)
        await audio.play()
        return new Promise<void>((resolve) => {
          audio.addEventListener('ended', () => resolve())
          // fallback resolve in case no ended event
          setTimeout(() => resolve(), 2000)
        })
      } catch (e) {
        return Promise.reject(e)
      }
    }

    const candidates = [
      `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${id}.ogg`,
      `/cries/${id}.mp3`,
      `/cries/${id}.ogg`,
      `/sounds/cries/${id}.mp3`,
    ]
    let played = false
    for (const candidate of candidates) {
      try {
        // Try loading & playing
        // eslint-disable-next-line no-await-in-loop
        await tryAudioPlay(candidate)
        played = true
        break
      } catch (e) {
        // try next
      }
    }

    // Fallback to synth if no audio file available
    if (!played) {
      try {
        const AudioContext =
          (window as any).AudioContext || (window as any).webkitAudioContext
        if (AudioContext) {
          const ctx = new AudioContext()
          const o = ctx.createOscillator()
          const g = ctx.createGain()
          o.type = 'sawtooth'
          o.frequency.value = 220 + (id % 40) * 6
          o.connect(g)
          g.connect(ctx.destination)
          g.gain.value = 0
          o.start()
          g.gain.linearRampToValueAtTime(0.25, ctx.currentTime + 0.02)
          g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.0)
          // Wait for the tone to play
          // eslint-disable-next-line no-await-in-loop
          await new Promise((res) => setTimeout(res, 1000))
          o.stop()
          ctx.close()
          played = true
        }
      } catch (err) {
        // ignore
      }
    }

    setIsPlaying(false)
  }, [currentPokemon, isPlaying, fieldResearch, isAudioEnabled, playPokemonCry])

  // Make guess
  const makeGuess = useCallback(async (selectedGuess = guess) => {
    if (!currentPokemon || !selectedGuess || isProcessing || gameEnded) return
    if (fieldResearch && (!isAudioEnabled || fieldAttemptInProgressRef.current || fieldFinishStartedRef.current)) return
    setIsProcessing(true)

    // Find the ID of the guess (which is a name)
    const guessedPokemon = pokemonData.find((p) => {
      const name =
        p.forms.find((f) => f.form === 'base')?.name ||
        p.forms[0]?.name ||
        '???'
      return name === selectedGuess
    })

    // We send the ID of the guessed pokemon as the answer
    const answerId = guessedPokemon ? guessedPokemon.id : selectedGuess

    if (fieldResearch) {
      if (typeof answerId !== 'number') {
        setIsProcessing(false)
        return
      }
      fieldAttemptInProgressRef.current = true
      setFieldAnswerError(undefined)
      try {
        const answer = await submitFieldResearchAnswer(answerId)
        if (!answer.success && !answer.gameOver) {
          setFieldAnswerError(answer.error || 'Couldn’t save your answer. Try again.')
          return
        }
        const didWin = answer.correct === true && answer.wins === 1
        setCorrectCount(didWin ? 1 : 0)
        setTopSpriteVisible(true)
        setAnswerFeedback(didWin ? 'correct' : 'incorrect')
        playSfx(didWin ? 'good' : 'bad')
        await finishFieldResearch(didWin,
          didWin && targetShiny ? 'You identified a shiny Pokémon!'
            : didWin ? 'Cry identified.' : answer.message || 'That wasn’t the right Pokémon.',
        )
      } catch {
        setFieldAnswerError('Couldn’t confirm your answer. Try again.')
      } finally {
        fieldAttemptInProgressRef.current = false
        setIsProcessing(false)
      }
      return
    }
    const result = await submitGameAnswer(answerId)

    if (!result.success) {
      if (result.error === 'Session expired or not found') {
        router.push('/game')
        return
      }
      if (result.gameOver) {
        setGameEnded(true)
        setIsProcessing(false)
        return
      }
    }

    const isCorrect = result.correct

    // Show the correct Pokemon sprite (which is currentPokemon, verifying it logic-wise)
    setTopSpriteVisible(true)
    setAnswerFeedback(isCorrect ? 'correct' : 'incorrect')

    if (isCorrect) {
      playSfx('good')
      setCorrectCount(result.wins)
      setPulseActive(true)

      // Check win condition
      if (result.gameOver) {
        // Completed
        const completeResult = await completeGame(
          encounter.id,
          result.wins >= (result.requiredWins || 5),
        )
        completionInvalidatesRef.current = completeResult.invalidates
        if (completeResult.success && completeResult.summary) {
          setSuccess(true)
          setResult({
            success: true,
            rewards: completeResult.summary,
            message: `You correctly identified ${result.wins} Pokémon!`,
          })
        } else {
          setSuccess(false)
          setResult({
            success: false,
            rewards: completeResult?.summary,
            message: `You identified ${result.wins || 0} of ${winRateNum} required.`,
          })
        }

        setGameEnded(true)
      } else {
        // Fast-paced: display pulse animation then hide before picking next
        await new Promise((resolve) => setTimeout(resolve, 300))
        setAnswerFeedback(null)
        setPulseActive(false)
        await new Promise((resolve) => setTimeout(resolve, 80))
        setTopSpriteVisible(false)
        await new Promise((resolve) => setTimeout(resolve, 80))

        // Next Pokemon
        if (result.nextPokemonId) {
          setCurrentPokemon(result.nextPokemonId)
          setGuess('')
        }
      }
    } else {
      // wrong answer — show correct Pokemon briefly, then immediately pick next pokemon
      playSfx('bad')
      await new Promise((resolve) => setTimeout(resolve, 500))
      setAnswerFeedback(null)

      if (result.gameOver) {
        const completeResult = await completeGame(encounter.id, false)
        completionInvalidatesRef.current = completeResult.invalidates
        setSuccess(false)
        setResult({
          success: false,
          rewards: completeResult?.summary,
          message:
            result.message ||
            `You identified ${result.wins || 0} of ${winRateNum} required.`,
        })
        setGameEnded(true)
      } else {
        setTopSpriteVisible(false)

        // Next Pokemon
        if (result.nextPokemonId) {
          setCurrentPokemon(result.nextPokemonId)
          setGuess('')
        }
      }
    }

    setIsProcessing(false)
  }, [currentPokemon, guess, encounter.id, isProcessing, gameEnded, fieldResearch, isAudioEnabled, finishFieldResearch, targetShiny, playSfx, router, winRateNum])

  // Pokemon options for select
  const pokemonOptions = useMemo(() => {
    return pokemonData
      .filter((p) => pokemonPool.includes(p.id))
      .map((pokemon) => {
        const name =
          pokemon.forms.find((f) => f.form === 'base')?.name ||
          pokemon.forms[0]?.name ||
          '???'
        return {
          value: name,
          label: name,
          id: pokemon.id,
        }
      })
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [pokemonPool])
  const useIconChoices = pokemonOptions.length < 8

  const pokemon = currentPokemon
    ? pokemonData.find((p) => p.id === currentPokemon)
    : null
  const pokemonName =
    (fieldFormId ? getPokemonForm(fieldFormId)?.name : undefined) ||
    pokemon?.forms.find((f) => f.form === 'base')?.name ||
    pokemon?.forms[0]?.name ||
    '???'

  return (
    <div className="min-h-dvh game-night bg-game-night-canvas text-game-night-ink">
      <main className="h-dvh w-full">
        <div className="h-full flex flex-col">
          {/* Game Area (Top 30%) */}
          <div className="relative h-[30%] overflow-hidden bg-game-night-surface">
            {/* Background Image if set on encounter - no fallback, no overlay */}
            {encounter.background ? (
              <Image
                src={encounter.background}
                alt="Background"
                fill
                className="object-cover"
              />
            ) : null}

            {/* Timer - Top Right */}
            <div className="absolute top-4 right-4 z-10">
              <GameTimer
                timeLeft={timeLeft}
                totalTime={encounter.settings.timeLimit || 60}
              />
            </div>

            {/* Progress - Top Left */}
            <div className="absolute top-4 left-4 z-10">
              <GameProgressChip wins={correctCount} required={winRateNum} />
            </div>

            {/* Scanner overlay when processing */}
            {isProcessing && (
              <motion.div
                initial={{ top: '-10%' }}
                animate={{ top: '110%' }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                className="pointer-events-none absolute left-0 right-0 z-20 h-1 bg-game-ochre/60 shadow-[0_0_15px_rgba(40,127,122,0.65)]"
              />
            )}

            {/* Top center sprite (appears over the background when a guess is made) */}
            <AnimatePresence>
              {pokemon && topSpriteVisible && (
                <motion.div
                  initial={{
                    opacity: 0,
                    scale: 0.5,
                    y: 20,
                    filter: 'blur(10px)',
                  }}
                  animate={{
                    opacity: 1,
                    scale: pulseActive ? 1.1 : 1,
                    y: 0,
                    filter: 'blur(0px)',
                  }}
                  exit={{
                    opacity: 0,
                    scale: 1.2,
                    filter: 'blur(10px)',
                    transition: { duration: 0.2 },
                  }}
                  transition={{ type: 'spring', damping: 15, stiffness: 200 }}
                  className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none"
                >
                  <div
                    className={cn(
                      'relative w-40 h-40 transition-all duration-300',
                      answerFeedback === 'correct' &&
                        'drop-shadow-[0_0_28px_rgba(74,222,128,0.8)]',
                      answerFeedback === 'incorrect' &&
                        'drop-shadow-[0_0_28px_rgba(248,113,113,0.8)]',
                    )}
                  >
                    <Image
                      src={getPokemonImageUrl(fieldFormId || pokemon.id.toString(), 'home', targetShiny)}
                      alt={pokemonName}
                      fill
                      className="object-contain drop-shadow-2xl scale-110"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {!topSpriteVisible && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="relative h-full flex items-center justify-center"
                >
                  {isPlaying && (
                    <>
                      <motion.div
                        initial={{ opacity: 0.8, scale: 1 }}
                        animate={{ opacity: 0, scale: 2 }}
                        transition={{
                          duration: 1,
                          repeat: Infinity,
                          ease: 'easeOut',
                        }}
                        className="pointer-events-none absolute h-20 w-20 rounded-full border-2 border-[#c9d8a7]/55"
                      />
                      <motion.div
                        initial={{ opacity: 0.8, scale: 1 }}
                        animate={{ opacity: 0, scale: 2.5 }}
                        transition={{
                          duration: 1,
                          repeat: Infinity,
                          ease: 'easeOut',
                          delay: 0.2,
                        }}
                        className="pointer-events-none absolute h-20 w-20 rounded-full border-2 border-game-ochre/35"
                      />
                    </>
                  )}
                  <div className="relative z-10 flex h-20 w-20 items-center justify-center rounded-md border border-[#f9f9f9]/20 bg-[#172733]/85 backdrop-blur-sm">
                    <div aria-hidden="true">
                      {isPlaying ? (
                        <Volume2 className="h-8 w-8 animate-pulse text-game-ochre" />
                      ) : (
                        <Volume2 className="h-8 w-8 text-[#f9f9f9]" />
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Answer Area (Bottom 70%) */}
          <div className="game-paper-background h-[70%] overflow-y-auto border-t border-game-border bg-game-surface px-4 py-5 text-game-ink">
            <div className="mx-auto flex h-full max-w-md flex-col lg:max-w-2xl">
              <SectionDivider>{fieldResearch ? 'Whose cry is it?' : 'Identify the Pokemon'}</SectionDivider>
              {fieldResearch && (
                <Button
                  type="button"
                  onClick={playCry}
                  disabled={isProcessing || gameEnded || !isAudioEnabled}
                  className="mt-3 h-12 w-full bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
                >
                  <Volume2 aria-hidden="true" className="size-5" />
                  {isAudioEnabled ? 'Play Cry' : 'Game audio is off'}
                </Button>
              )}
              {fieldAnswerError && <p role="alert" className="mt-2 text-sm text-game-danger">{fieldAnswerError}</p>}
              {/* Horizontal Rule */}
              <hr className="mt-auto mb-6" />

              <div className="space-y-6 pb-8">
                <div className="space-y-4">
                  {useIconChoices ? (
                    <div
                      className={cn(
                        'mx-auto grid w-full max-w-sm gap-3',
                        pokemonOptions.length <= 4
                          ? 'grid-cols-2'
                          : 'grid-cols-3',
                      )}
                    >
                      {pokemonOptions.map((option) => (
                        <Button
                          key={option.id}
                          type="button"
                          variant="outline"
                          aria-label={`Guess ${option.label}`}
                          onClick={() => {
                            void makeGuess(option.value)
                          }}
                          disabled={isProcessing || isPlaying || (fieldResearch && (!isAudioEnabled || gameEnded))}
                          aria-busy={isProcessing}
                          className="aspect-square h-auto flex-col gap-1 p-2"
                        >
                          <span className="relative h-16 w-16 shrink-0 sm:h-20 sm:w-20">
                            <Image
                              src={getPokemonImageUrl(
                                option.id.toString(),
                                'sprite',
                              )}
                              alt=""
                              fill
                              className="object-contain"
                            />
                          </span>
                          <span className="max-w-full truncate text-xs font-semibold">
                            {option.label}
                          </span>
                        </Button>
                      ))}
                    </div>
                  ) : (
                    <Select value={guess} onValueChange={setGuess}>
                      <SelectTrigger
                        data-haptic-manual="true"
                        className="w-full h-12 text-sm"
                      >
                        <SelectValue placeholder="Select a Pokémon..." />
                      </SelectTrigger>
                      <SelectContent
                        position="item-aligned"
                        className="max-h-[min(var(--radix-select-content-available-height),60dvh,24rem)] touch-pan-y overscroll-contain"
                      >
                        <div className="px-2 py-2">
                          <input
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onKeyDown={(e) => e.stopPropagation()}
                            placeholder="Search Pokémon..."
                            className="game-focus-ring mb-2 w-full rounded-md border border-game-border bg-game-surface-raised px-3 py-2 text-sm text-game-ink placeholder:text-game-muted"
                          />
                        </div>
                        {pokemonOptions
                          .filter((o) =>
                            o.label
                              .toLowerCase()
                              .includes(searchTerm.trim().toLowerCase()),
                          )
                          .map((option) => (
                            <SelectItem
                              key={option.id}
                              value={option.value}
                              data-haptic-manual="true"
                              className="text-lg"
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  )}
                  {!fieldResearch && <Button
                    variant="default"
                    type="button"
                    onClick={useIconChoices || !guess ? playCry : () => makeGuess()}
                    disabled={isPlaying || isProcessing}
                    aria-pressed={isPlaying}
                    aria-busy={isProcessing}
                    className="h-12 w-full bg-game-charcoal text-base font-bold tracking-wide text-game-cream shadow-sm hover:bg-game-charcoal-strong"
                  >
                    {isProcessing ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : isPlaying ? (
                      <>
                        <VolumeX className="w-5 h-5" />
                        Listen...
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-5 h-5" />
                        {useIconChoices || !guess ? 'Play Cry' : 'Guess'}
                      </>
                    )}
                  </Button>}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      {showCatchChoice && result?.shinyCatchFormId && (
        <FieldResearchShinyCatchChoice
          activityId={encounter.id}
          startedAt={initialState.startTime}
          formId={result.shinyCatchFormId}
          onRefresh={() => refreshUser(true, completionInvalidatesRef.current)}
        />
      )}
      {result && !showCatchChoice && (
        <RewardResultOverlay
          result={result}
          background={encounter.background}
          onClose={() => {
            refreshUser(true, completionInvalidatesRef.current)
            router.push('/game/explore')
          }}
          icon={encounter.icon}
          iconAlt={encounter.name}
          title={result.success ? 'Success' : 'Fail'}
          onFollowUp={result.shinyCatchFormId ? () => setShowCatchChoice(true) : undefined}
          secondaryAction={
            !result.shinyCatchFormId && (initialState?.encounter?.isEligibleForReplay ||
            encounter?.isEligibleForReplay) ? (
              <Button
                size="lg"
                type="button"
                onClick={async () => {
                  try {
                    const res = await startActivity(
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
