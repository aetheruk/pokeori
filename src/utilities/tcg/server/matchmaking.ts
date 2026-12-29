import 'server-only'
import {
  type TcgPvpStatus,
  pvpStatusKey,
  pvpMatchKey,
  pvpBattleKey,
} from '@/utilities/tcg/battle-session.server'
import { randomInt, randomUUID } from 'node:crypto'
import { getGameById, type TcgBattleGameConfig } from '@/data/games'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redis } from '@/utilities/redis'
import {
  dealTcgBattleOpeningHand,
  normalizeTcgBattleEnergyType,
  TCG_BATTLE_FORMATS,
  validateTcgBattleDeck,
  type TcgPvpSharedBattleState,
} from '@/utilities/tcg/tcg-battle'
import { getTcgCardSeriesById } from '@/utilities/tcg/tcg'
import { type GameActivityState } from '@/app/(frontend)/game/_shared/activity-actions'
import { getUserInventoryMap, getUserTcgMap } from '@/utilities/user-state'
import { KID_MODE_ACCESS_ERROR } from '@/utilities/kid-mode'
import {
  BATTLE_TTL_SECONDS,
  GAME_TTL_SECONDS,
  PVP_ACTION_TIMEOUT_MS,
  type TcgPvpMatch,
  type ValidatedTcgPvpDeck,
  type StoredGenerationDeckEntry,
} from './battle-types'

export function isTcgPvpEncounter(
  encounter: TcgBattleGameConfig,
): encounter is TcgBattleGameConfig & {
  settings: TcgBattleGameConfig['settings'] & { battleMode: 'pvp' }
} {
  return encounter.settings.battleMode === 'pvp'
}

export function normalizeDecksByGeneration(
  value: unknown,
): Record<string, StoredGenerationDeckEntry> {
  const raw = (value || {}) as Record<string, unknown>
  const result: Record<string, StoredGenerationDeckEntry> = {}
  for (const [generation, generationDecks] of Object.entries(raw)) {
    if (!generation || !generationDecks || typeof generationDecks !== 'object')
      continue
    const entry = generationDecks as Record<string, unknown>
    if (!Array.isArray(entry.cards)) continue
    result[generation] = {
      cards: entry.cards.filter((id): id is string => typeof id === 'string'),
      energy: normalizeTcgBattleEnergyType(entry.energy) || undefined,
    }
  }
  return result
}

async function validateTcgPvpDeckForUser(
  userId: string,
  encounter: TcgBattleGameConfig,
  knownUser?: any,
): Promise<
  | { success: true; deck: ValidatedTcgPvpDeck }
  | { success: false; error: string }
> {
  const payload = await getPayload({ config: configPromise })
  const user =
    knownUser ||
    (await payload
      .findByID({ collection: 'users', id: userId })
      .catch(() => null))
  if (!user) return { success: false, error: 'Trainer not found.' }
  if (user.kidMode === true) {
    return { success: false, error: KID_MODE_ACCESS_ERROR }
  }

  const [collection, inventory] = await Promise.all([
    getUserTcgMap(payload as any, userId),
    getUserInventoryMap(payload as any, userId),
  ])
  if ((inventory['deck-box'] || 0) <= 0) {
    return { success: false, error: 'Deck Box required.' }
  }

  const { requiredSeries } = encounter.settings
  const decksByGeneration = normalizeDecksByGeneration(
    (user as any).tcgDecksByGeneration,
  )
  const selectedDeck = decksByGeneration[requiredSeries]
  if (!selectedDeck) {
    return {
      success: false,
      error: `Set up a 15-card deck for ${requiredSeries} first.`,
    }
  }
  if (
    selectedDeck.cards.some(
      (cardId) => getTcgCardSeriesById(cardId) !== requiredSeries,
    )
  ) {
    return {
      success: false,
      error: `Your deck must use only ${requiredSeries} cards.`,
    }
  }

  const validation = await validateTcgBattleDeck(
    selectedDeck.cards,
    collection,
  )
  if (!validation.valid) {
    return { success: false, error: validation.errors.join(' ') }
  }

  return {
    success: true,
    deck: {
      cards: validation.cards,
      energy: selectedDeck.energy,
      trainer: {
        name: user.trainerName || 'Trainer',
        icon: user.icon,
        banner: user.banner,
        title: user.title,
      },
    },
  }
}

export async function assertPreparedTcgPvp(
  userId: string,
  encounterId: string,
  knownUser?: any,
) {
  const session = (await redis.get(
    `game:${userId}`,
  )) as GameActivityState | null
  if (!session || session.encounterId !== encounterId) {
    return {
      success: false as const,
      error: 'Open this TCG PVP table from Explore before matchmaking.',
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
  const deck = await validateTcgPvpDeckForUser(userId, encounter, knownUser)
  if (!deck.success) return deck
  await redis.expire(`game:${userId}`, GAME_TTL_SECONDS)
  return { success: true as const, encounter, deck: deck.deck }
}

export async function initializeTcgPvpMatch(
  encounter: TcgBattleGameConfig,
  firstUserId: string,
  secondUserId: string,
) {
  const [firstValidation, secondValidation] = await Promise.all([
    assertPreparedTcgPvp(firstUserId, encounter.id),
    assertPreparedTcgPvp(secondUserId, encounter.id),
  ])
  if (!firstValidation.success) return firstValidation
  if (!secondValidation.success) return secondValidation

  const firstUserStarts = randomInt(0, 2) === 0
  const canonicalPlayerId = firstUserStarts ? firstUserId : secondUserId
  const canonicalOpponentId = firstUserStarts ? secondUserId : firstUserId
  const canonicalPlayerDeck = firstUserStarts
    ? firstValidation.deck
    : secondValidation.deck
  const canonicalOpponentDeck = firstUserStarts
    ? secondValidation.deck
    : firstValidation.deck
  const matchId = `tcg_pvp_${randomUUID()}`
  const now = Date.now()
  const startingEnergy = TCG_BATTLE_FORMATS.standard.startingEnergy
  const playerOpening = dealTcgBattleOpeningHand(canonicalPlayerDeck.cards)
  const opponentOpening = dealTcgBattleOpeningHand(canonicalOpponentDeck.cards)
  const state: TcgPvpSharedBattleState = {
    userId: canonicalPlayerId,
    encounterId: encounter.id,
    battleMode: 'pvp',
    matchId,
    participantIds: {
      player: canonicalPlayerId,
      opponent: canonicalOpponentId,
    },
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
      energy: startingEnergy,
      selectedEnergy: canonicalPlayerDeck.energy,
    },
    opponent: {
      deck: opponentOpening.deck,
      hand: opponentOpening.hand,
      front: [],
      back: [],
      discard: [],
      energy: startingEnergy,
      selectedEnergy: canonicalOpponentDeck.energy,
    },
    consecutivePasses: 0,
    log: ['Both collectors are arranging their opening cards.'],
    playerTrainer: canonicalPlayerDeck.trainer,
    enemyTrainer: canonicalOpponentDeck.trainer,
    ready: { player: false, opponent: false },
    revision: 1,
    deadlineAt: now + PVP_ACTION_TIMEOUT_MS,
    startedAt: now,
    updatedAt: now,
  }
  const match: TcgPvpMatch = {
    matchId,
    encounterId: encounter.id,
    participantIds: [canonicalPlayerId, canonicalOpponentId],
    createdAt: now,
  }

  await Promise.all([
    redis.set(pvpMatchKey(matchId), match, { ex: BATTLE_TTL_SECONDS }),
    redis.set(pvpBattleKey(matchId), state, { ex: BATTLE_TTL_SECONDS }),
    redis.set(
      pvpStatusKey(firstUserId),
      {
        status: 'matched',
        encounterId: encounter.id,
        matchId,
      } satisfies TcgPvpStatus,
      { ex: BATTLE_TTL_SECONDS },
    ),
    redis.set(
      pvpStatusKey(secondUserId),
      {
        status: 'matched',
        encounterId: encounter.id,
        matchId,
      } satisfies TcgPvpStatus,
      { ex: BATTLE_TTL_SECONDS },
    ),
  ])

  return { success: true as const, matchId }
}
