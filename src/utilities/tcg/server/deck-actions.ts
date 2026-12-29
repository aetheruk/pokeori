import 'server-only'
import {
  withTcgPvpLock,
  withTcgBattleLock,
  loadTcgPvpStatus,
  loadTcgPvpSharedState,
} from '@/utilities/tcg/battle-session.server'
import { randomUUID } from 'node:crypto'
import { getGameById, type TcgBattleGameConfig } from '@/data/games'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redis } from '@/utilities/redis'
import {
  arrangeOpponentOpeningCards,
  dealTcgBattleOpeningHand,
  canTcgBattleUseElectricStart,
  TCG_BATTLE_FORMATS,
  validateTcgBattleDeck,
  toTcgPvpPerspectiveState,
  type TcgBattleCardState,
  type TcgBattleState,
} from '@/utilities/tcg/tcg-battle'
import { getTcgCardSeriesById } from '@/utilities/tcg/tcg'
import { checkActionRateLimit } from '@/utilities/game-integrity'
import { getUser, type GameActivityState } from '@/app/(frontend)/game/_shared/activity-actions'
import { startGame } from '@/app/(frontend)/game/games/actions'
import { getUserTcgMap } from '@/utilities/user-state'
import { KID_MODE_ACCESS_ERROR } from '@/utilities/kid-mode'
import {
  createEconomyRequestId,
  getEconomyActionErrorMessage,
  runEconomyAction,
} from '@/utilities/economy/transactions'
import { type TcgBattleActionResult, PVP_ACTION_TIMEOUT_MS } from './battle-types'
import { findCard, clearDamageEvents } from './card-events'
import { drawTcgBattleTurnStartCard } from './turn-effects'
import { getTcgPvpSideName } from './pvp-turns'
import { runOpponentTurn } from './opponent-turn'
import {
  battleKey,
  rejectTcgBattleStart,
  getActiveTcgBattleEncounter,
  loadState,
  saveState,
} from './match-state'
import { isTcgPvpEncounter, normalizeDecksByGeneration, assertPreparedTcgPvp } from './matchmaking'
import { resolveExpiredTcgPvpDeadline, runTcgPvpMutation } from './pvp-mutations'
import { getTcgBattleTrainerCards, getTcgBattleOvereagerStartingSide } from './match-setup'

export async function executePrepareTcgPvp(encounterId: string) {
  try {
    const user = await getUser()
    if (!user) return { success: false as const, error: 'Not authenticated' }
    if (user.kidMode === true) {
      return { success: false as const, error: KID_MODE_ACCESS_ERROR }
    }

    const existingStatus = await loadTcgPvpStatus(user.id)
    if (existingStatus?.matchId) {
      return {
        success: true as const,
        status: existingStatus.status,
        matchId: existingStatus.matchId,
      }
    }
    const pokemonPvpStatus = await redis.get<{ status?: string }>(
      `pvp:status:${user.id}`,
    )
    if (pokemonPvpStatus) {
      return {
        success: false as const,
        error: 'Finish or leave your current PVP battle first.',
      }
    }

    const encounter = getGameById(encounterId) as
      | TcgBattleGameConfig
      | undefined
    if (encounter?.gameType !== 'tcg-battle') {
      return { success: false as const, error: 'Invalid TCG PVP table.' }
    }
    if (!isTcgPvpEncounter(encounter)) {
      return { success: false as const, error: 'Invalid TCG PVP table.' }
    }

    const start = await startGame(encounterId, true)
    if (!start.success) return start
    const prepared = await assertPreparedTcgPvp(user.id, encounterId, user)
    if (!prepared.success) {
      await redis.del(`game:${user.id}`)
      return prepared
    }
    return { success: true as const, status: 'ready' as const }
  } catch (error) {
    return {
      success: false as const,
      error:
        error instanceof Error ? error.message : 'Unable to prepare TCG PVP.',
    }
  }
}

export async function executeStartTcgBattle(
  encounterId: string,
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    const rateLimit = await checkActionRateLimit(
      user.id,
      'tcg-battle-start',
      20,
      60,
    )
    if (!rateLimit.allowed)
      return { success: false, error: 'Too many battle starts. Please wait.' }

    const activeEncounter = await getActiveTcgBattleEncounter(
      user.id,
      encounterId,
    )
    if (isTcgPvpEncounter(activeEncounter)) {
      const status = await loadTcgPvpStatus(user.id)
      if (!status?.matchId) {
        return {
          success: false,
          error: 'Join a friendly lobby or Quick Match from Explore first.',
        }
      }
      return await withTcgPvpLock(status.matchId, async () => {
        const shared = await loadTcgPvpSharedState(status.matchId as string)
        if (!shared) return { success: false, error: 'TCG PVP match expired.' }
        await resolveExpiredTcgPvpDeadline(shared)
        const perspective = toTcgPvpPerspectiveState(shared, user.id)
        if (!perspective) {
          return { success: false, error: 'Not a match participant.' }
        }
        return { success: true, state: perspective }
      })
    }

    return await withTcgBattleLock(user.id, async () => {
      const encounter = await getActiveTcgBattleEncounter(user.id, encounterId)
      const activityState = (await redis.get(
        `game:${user.id}`,
      )) as GameActivityState | null
      if (!activityState || activityState.encounterId !== encounter.id) {
        return { success: false, error: 'No active research encounter.' }
      }
      const existing = (await redis.get(
        battleKey(user.id),
      )) as TcgBattleState | null
      if (
        existing &&
        existing.encounterId === encounter.id &&
        existing.activityStartTime === activityState.startTime
      ) {
        const trainers = getTcgBattleTrainerCards(user, encounter)
        existing.playerTrainer =
          existing.playerTrainer || trainers.playerTrainer
        existing.enemyTrainer = existing.enemyTrainer || trainers.enemyTrainer
        await saveState(existing)
        return { success: true, state: existing }
      }

      const requiredSeries = encounter.settings.requiredSeries
      const decksByGeneration = normalizeDecksByGeneration(
        (user as any).tcgDecksByGeneration,
      )
      const requiredSeriesDecks = decksByGeneration[requiredSeries] || {}
      const payload = await getPayload({ config: configPromise })
      const collection = await getUserTcgMap(payload as any, user.id)
      const selectedDeckEntry = requiredSeriesDecks
      if (!selectedDeckEntry) {
        return rejectTcgBattleStart(
          user.id,
          `Set up a 15-card deck for ${requiredSeries} first.`,
        )
      }

      const selectedDeckIds = selectedDeckEntry.cards
      if (
        selectedDeckIds.some(
          (cardId) => getTcgCardSeriesById(cardId) !== requiredSeries,
        )
      ) {
        return rejectTcgBattleStart(
          user.id,
          `Your deck must use only ${requiredSeries} cards.`,
        )
      }
      const playerDeck = await validateTcgBattleDeck(
        selectedDeckIds,
        collection,
      )
      if (!playerDeck.valid) {
        return rejectTcgBattleStart(user.id, playerDeck.errors.join(' '))
      }

      const opponentCardIds = encounter.settings.opponentDeckCardIds
      if (!opponentCardIds) {
        return rejectTcgBattleStart(user.id, 'Opponent deck is missing.')
      }
      const opponentOffSeries = opponentCardIds.some(
        (cardId) => getTcgCardSeriesById(cardId) !== requiredSeries,
      )
      if (opponentOffSeries) {
        return rejectTcgBattleStart(
          user.id,
          `Opponent deck must use only ${requiredSeries} cards.`,
        )
      }

      const opponentDeckValidation = await validateTcgBattleDeck(
        opponentCardIds,
        Object.fromEntries(opponentCardIds.map((cardId) => [cardId, 1])),
      )
      if (!opponentDeckValidation.valid) {
        return rejectTcgBattleStart(
          user.id,
          `Opponent deck is invalid. ${opponentDeckValidation.errors.join(' ')}`,
        )
      }
      const opponentDeck = opponentDeckValidation.cards

      if (encounter.settings.cost) {
        const { amount, currencyType } = encounter.settings.cost
        let chargeResult: { success: true } | { success: false; error: string }
        try {
          chargeResult = await runEconomyAction(
            {
              userId: user.id,
              action: 'tcg-battle-entry',
              requestId: createEconomyRequestId(
                `${encounter.id}:${activityState.startTime}`,
              ),
              payload: payload as any,
            },
            async ({ req }) => {
              const freshUser = await payload.findByID({
                collection: 'users',
                id: user.id,
                req,
              })
              const balance = freshUser.currency?.[currencyType] || 0
              if (balance < amount) {
                return {
                  success: false as const,
                  error: `You need ${amount} Crystals to start this battle.`,
                }
              }

              await payload.update({
                collection: 'users',
                id: user.id,
                data: {
                  currency: {
                    ...freshUser.currency,
                    [currencyType]: balance - amount,
                  },
                },
                req,
              })
              return { success: true as const }
            },
          )
        } catch (error) {
          return {
            success: false,
            error: getEconomyActionErrorMessage(error),
          }
        }

        if (!chargeResult.success) {
          return rejectTcgBattleStart(user.id, chargeResult.error)
        }
      }

      const playerOpening = dealTcgBattleOpeningHand(playerDeck.cards)
      const opponentOpening = dealTcgBattleOpeningHand(opponentDeck)
      const opponentBoard = arrangeOpponentOpeningCards(opponentOpening.hand)
      const energy = TCG_BATTLE_FORMATS.standard.startingEnergy
      const trainers = getTcgBattleTrainerCards(user, encounter)

      const state: TcgBattleState = {
        userId: user.id,
        encounterId: encounter.id,
        activityStartTime: activityState.startTime,
        format: 'standard',
        phase: 'arranging',
        turnNumber: 1,
        activeSide: 'player',
        player: {
          deck: playerOpening.deck,
          hand: playerOpening.hand,
          front: [],
          back: [],
          discard: [],
          energy,
          selectedEnergy: selectedDeckEntry?.energy,
        },
        opponent: {
          deck: opponentOpening.deck,
          hand: opponentBoard.hand,
          front: opponentBoard.front,
          back: [],
          discard: [],
          energy,
          selectedEnergy: encounter.settings.opponentEnergyType,
        },
        consecutivePasses: 0,
        log: [playerOpening.mulligans ? `Your opening hand was reshuffled ${playerOpening.mulligans} time${playerOpening.mulligans === 1 ? '' : 's'} to find a Basic Pokémon.` : 'Choose at least 1 Basic Pokémon for your front row. Fill all 3 front slots before playing Pokémon onto the Bench.'],
        playerTrainer: trainers.playerTrainer,
        enemyTrainer: trainers.enemyTrainer,
        startedAt: Date.now(),
        updatedAt: Date.now(),
      }

      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    console.error('[TCG Battle] Failed to start battle.', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unable to start battle.',
    }
  }
}

export async function executeArrangeTcgBattle(
  frontIds: string[],
  backIds: string[],
  expectedRevision?: number,
): Promise<TcgBattleActionResult> {
  try {
    const user = await getUser()
    if (!user) return { success: false, error: 'Not authenticated' }

    const encounter = await getActiveTcgBattleEncounter(user.id)
    if (isTcgPvpEncounter(encounter)) {
      return runTcgPvpMutation(
        user.id,
        expectedRevision,
        (state, viewerSide) => {
          if (state.phase !== 'arranging') return 'Battle is already arranged.'
          if (state.ready[viewerSide]) return 'Your cards are already arranged.'
          const ids = [...frontIds, ...backIds]
          if (frontIds.length < 1 || frontIds.length > 3 || backIds.length !== 0 || new Set(ids).size !== frontIds.length) return 'Choose 1 to 3 Basic Pokémon for your front row.'
          const side = state[viewerSide]
          const front = frontIds.map((id) => findCard(side.hand, id))
          if (front.some((card) => !card || !card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && !canTcgBattleUseElectricStart(card, state.playerGoesSecond)) || !front.some((card) => Boolean(card?.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')))) return 'Your opening front row needs a Basic Pokémon; Electric Start Manectric is also allowed when you go second.'
          side.front = front as TcgBattleCardState[]
          side.back = []
          side.hand = side.hand.filter((card) => !ids.includes(card.instanceId))
          state.ready[viewerSide] = true
          state.lastAction = {
            id: randomUUID(),
            side: viewerSide,
            kind: 'arrange',
          }
          clearDamageEvents(state)
          if (state.ready.player && state.ready.opponent) {
            state.phase = 'battle'
            const overeagerStartingSide = getTcgBattleOvereagerStartingSide(state.player.front, state.opponent.front)
            state.activeSide = overeagerStartingSide || 'player'
            drawTcgBattleTurnStartCard(state, state.activeSide)
            state.deadlineAt = Date.now() + PVP_ACTION_TIMEOUT_MS
            state.log.unshift(`Both collectors are ready. Battle started${overeagerStartingSide ? ` with ${getTcgPvpSideName(state, overeagerStartingSide)} going first from Sableye's Overeager` : ''}.`)
          } else {
            state.log.unshift(
              `${getTcgPvpSideName(state, viewerSide)} is ready.`,
            )
          }
        },
      )
    }

    return await withTcgBattleLock(user.id, async () => {
      const state = await loadState(user.id)
      await getActiveTcgBattleEncounter(user.id, state.encounterId)
      if (state.phase !== 'arranging')
        return { success: false, error: 'Battle is already arranged.' }

      const ids = [...frontIds, ...backIds]
      if (frontIds.length < 1 || frontIds.length > 3 || backIds.length !== 0 || new Set(ids).size !== frontIds.length) {
        return {
          success: false,
          error: 'Choose 1 to 3 Basic Pokémon for your front row.',
        }
      }

      const front = frontIds.map((id) => findCard(state.player.hand, id))
      if (front.some((card) => !card || !card.subtypes.some((subtype) => subtype.toLowerCase() === 'basic') && !canTcgBattleUseElectricStart(card, state.playerGoesSecond)) || !front.some((card) => Boolean(card?.subtypes.some((subtype) => subtype.toLowerCase() === 'basic')))) {
        return { success: false, error: 'Your opening front row needs a Basic Pokémon; Electric Start Manectric is also allowed when you go second.' }
      }

      state.player.front = front as TcgBattleCardState[]
      state.player.back = []
      state.player.hand = state.player.hand.filter((card) => !ids.includes(card.instanceId))
      clearDamageEvents(state)
      state.phase = 'battle'
      const overeagerStartingSide = getTcgBattleOvereagerStartingSide(state.player.front, state.opponent.front)
      state.activeSide = overeagerStartingSide || 'player'
      drawTcgBattleTurnStartCard(state, state.activeSide)
      state.log.unshift(`Battle started${overeagerStartingSide === 'opponent' ? ' with the opponent going first from Sableye\'s Overeager' : ''}.`)
      if (state.activeSide === 'opponent') runOpponentTurn(state)
      await saveState(state)
      return { success: true, state }
    })
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Unable to arrange battle.',
    }
  }
}
