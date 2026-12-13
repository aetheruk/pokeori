'use server'

import { revalidatePath } from 'next/cache'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { headers } from 'next/headers'
import type { CardDrawParams, CardDrawResult } from '@/utilities/tcg/tcg-card-draw'
import { drawRandomTcgCard } from '@/utilities/tcg/tcg-card-draw'
import {
  autoBuildTcgBattleDeck,
  normalizeTcgBattleEnergyType,
  TCG_BATTLE_FORMATS,
  validateTcgBattleDeck,
  type TcgBattleCardSummary,
  type TcgBattleEnergyType,
} from '@/utilities/tcg/tcg-battle'
import { getAllTcgSets, getTcgCardSeriesById } from '@/utilities/tcg/tcg'
import { getTcgSeriesInReleaseOrder } from '@/utilities/tcg/set-order'
import {
  getUserInventoryMap,
  getUserCompletedTasksMap,
  getUserTcgMap,
  setUserTcgMap,
} from '@/utilities/user-state'
import { getEconomyActionErrorMessage, runEconomyAction } from '@/utilities/economy/transactions'
import { UNDERGROUND_SOCIETY_GUILD_ID } from '@/data/guilds/underground-society'
import { MOM_BANK_TASK_ID } from '@/data/mom-bank'
import { momBankDepositNotice, splitMomBankPayout } from '@/utilities/economy/mom-bank'

export interface DrawActionState {
  ok: boolean
  error?: string
  result?: CardDrawResult
  params?: NormalizedParams
  submittedAt?: string
}

export interface TcgDeckActionResult {
  ok: boolean
  error?: string
  generationDecks?: Record<string, { cards: string[]; energy?: TcgBattleEnergyType }>
  generations?: string[]
  ownedGenerations?: string[]
  resetLegacyDecks?: boolean
  generation?: string
  deck?: string[]
  cards?: TcgBattleCardSummary[]
  totalCost?: number
  costLimit?: number
  startingEnergy?: number
  validation?: Record<string, { valid: boolean; errors: string[]; totalCost: number }>
}

type TcgDeckEntry = { cards: string[]; energy?: TcgBattleEnergyType }
type TcgGenerationDeckMap = Record<string, TcgDeckEntry>
const CARD_CRYSTALIZER_ITEM_ID = 'card-crystalizer'

function normalizeGenerationDecks(
  value: unknown,
): TcgGenerationDeckMap {
  const raw = (value || {}) as Record<string, unknown>
  const result: TcgGenerationDeckMap = {}
  for (const [generation, generationDecks] of Object.entries(raw)) {
    if (!generation || !generationDecks || typeof generationDecks !== 'object') continue
    const entry = generationDecks as Record<string, unknown>
    if (!Array.isArray(entry.cards)) continue
    result[generation] = {
      cards: entry.cards.filter((id): id is string => typeof id === 'string'),
      energy: normalizeTcgBattleEnergyType(entry.energy) || undefined,
    }
  }
  return result
}

function hasLegacyDeckData(user: Record<string, unknown>): boolean {
  const decks = (user.tcgDecksByGeneration || {}) as Record<string, unknown>
  const hasFormatDecks = Object.values(decks).some((value) =>
    Boolean(value && typeof value === 'object' && !Array.isArray(value) && ['baby', 'champions', 'masters'].some((format) => format in (value as Record<string, unknown>))),
  )
  const oldDecks = user.tcgDecks
  return hasFormatDecks || Boolean(oldDecks && typeof oldDecks === 'object' && Object.keys(oldDecks as Record<string, unknown>).length)
}

function getKnownTcgGenerations(): string[] {
  return getTcgSeriesInReleaseOrder(getAllTcgSets())
}

function ensureGeneration(generationInput: string): string | null {
  const generation = generationInput.trim()
  if (!generation) return null
  const known = getKnownTcgGenerations()
  return known.includes(generation) ? generation : null
}

function filterDeckToGeneration(deck: string[], generation: string): string[] {
  return deck.filter((cardId) => getTcgCardSeriesById(cardId) === generation)
}

function generationSupportsEnergyType(generation: string, energyType: TcgBattleEnergyType): boolean {
  for (const set of getAllTcgSets()) {
    if (set.series !== generation) continue
    for (const card of set.cards) {
      if ((card.types || []).includes(energyType)) return true
    }
  }
  return false
}

async function getAuthedUserForDecks() {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  return { payload, user }
}

function hasDeckBox(inventory: Record<string, number>): boolean {
  return (inventory['deck-box'] || 0) > 0
}

function hasCardCrystalizer(inventory: Record<string, number>): boolean {
  return (inventory[CARD_CRYSTALIZER_ITEM_ID] || 0) > 0
}

export async function getTcgDecks(): Promise<TcgDeckActionResult> {
  try {
    const { payload, user } = await getAuthedUserForDecks()
    if (!user) return { ok: false, error: 'You must be logged in.' }
    const [inventory, collection] = await Promise.all([
      getUserInventoryMap(payload as any, user.id),
      getUserTcgMap(payload as any, user.id),
    ])
    if (!hasDeckBox(inventory)) return { ok: false, error: 'Deck Box required.' }

    const resetLegacyDecks = hasLegacyDeckData(user as unknown as Record<string, unknown>)
    if (resetLegacyDecks) {
      await payload.update({
        collection: 'users',
        id: user.id,
        data: { tcgDecksByGeneration: {}, tcgDecks: {} } as any,
      })
    }
    const generationDecks = resetLegacyDecks ? {} : normalizeGenerationDecks((user as any).tcgDecksByGeneration)
    const generations = getKnownTcgGenerations()
    const ownedGenerations = generations.filter((generation) =>
      Object.entries(collection).some(
        ([cardId, quantity]) => quantity > 0 && getTcgCardSeriesById(cardId) === generation,
      ),
    )
    const validation = {} as Record<string, { valid: boolean; errors: string[]; totalCost: number }>

    for (const generation of generations) {
      const generationDeck = filterDeckToGeneration(generationDecks[generation]?.cards || [], generation)
      const result = await validateTcgBattleDeck(generationDeck, collection)
      validation[generation] = { valid: result.valid, errors: result.errors, totalCost: result.totalCost }
    }

    return { ok: true, generationDecks, generations, ownedGenerations, validation, resetLegacyDecks }
  } catch (error) {
    console.error('[TCG Decks] Failed to load decks.', error)
    return { ok: false, error: error instanceof Error ? error.message : 'Unable to load decks.' }
  }
}

export async function saveTcgDeck(
  generationInput: string,
  cardIds: string[],
  energyTypeInput?: string | null,
): Promise<TcgDeckActionResult> {
  try {
    const generation = ensureGeneration(generationInput)
    if (!generation) return { ok: false, error: 'Invalid generation.' }
    const energyType = energyTypeInput ? normalizeTcgBattleEnergyType(energyTypeInput) : null
    if (energyTypeInput && !energyType) return { ok: false, error: 'Invalid energy type.' }
    if (energyType && !generationSupportsEnergyType(generation, energyType)) {
      return { ok: false, error: `Selected energy type is unavailable in ${generation}.` }
    }

    const { payload, user } = await getAuthedUserForDecks()
    if (!user) return { ok: false, error: 'You must be logged in.' }
    const [inventory, collection] = await Promise.all([
      getUserInventoryMap(payload as any, user.id),
      getUserTcgMap(payload as any, user.id),
    ])
    if (!hasDeckBox(inventory)) return { ok: false, error: 'Deck Box required.' }

    const generationCards = filterDeckToGeneration(cardIds, generation)
    if (generationCards.length !== cardIds.length) {
      return { ok: false, error: `Deck contains cards outside the ${generation} generation.` }
    }
    if (generationCards.length > 15) {
      return { ok: false, error: 'Deck cannot contain more than 15 cards.' }
    }

    const uniqueCards = new Set(generationCards)
    if (uniqueCards.size !== generationCards.length) {
      return { ok: false, error: 'Deck cannot contain duplicate cards.' }
    }

    for (const cardId of generationCards) {
      if ((collection[cardId] || 0) <= 0) {
        return { ok: false, error: 'Deck contains cards you do not own.' }
      }
    }

    const validation =
      generationCards.length === 15
        ? await validateTcgBattleDeck(generationCards, collection)
        : {
            valid: true,
            errors: [],
            cards: [],
            totalCost: 0,
          }
    if (!validation.valid) return { ok: false, error: validation.errors.join(' '), ...validation }

    const generationDecks = normalizeGenerationDecks((user as any).tcgDecksByGeneration)
    const targetGenerationDeck = {
      cards: generationCards,
      energy: energyType || undefined,
    }
    generationDecks[generation] = targetGenerationDeck

    await payload.update({
      collection: 'users',
      id: user.id,
      data: { tcgDecksByGeneration: generationDecks } as any,
    })

    revalidatePath('/game')
    revalidatePath('/game/tcg')
    return {
      ok: true,
      generationDecks,
      generation,
      deck: targetGenerationDeck.cards,
      cards: validation.cards,
      totalCost: validation.totalCost,
      costLimit: TCG_BATTLE_FORMATS.standard.deckCostLimit,
      startingEnergy: TCG_BATTLE_FORMATS.standard.startingEnergy,
    }
  } catch (error) {
    console.error('[TCG Decks] Failed to save deck.', error)
    return { ok: false, error: error instanceof Error ? error.message : 'Unable to save deck.' }
  }
}

export async function autoBuildTcgDeck(
  generationInput: string,
): Promise<TcgDeckActionResult> {
  try {
    const generation = ensureGeneration(generationInput)
    if (!generation) return { ok: false, error: 'Invalid generation.' }

    const { payload, user } = await getAuthedUserForDecks()
    if (!user) return { ok: false, error: 'You must be logged in.' }
    const [inventory, collection] = await Promise.all([
      getUserInventoryMap(payload as any, user.id),
      getUserTcgMap(payload as any, user.id),
    ])
    if (!hasDeckBox(inventory)) return { ok: false, error: 'Deck Box required.' }

    const generationCollection = Object.fromEntries(
      Object.entries(collection).filter(([cardId, qty]) => qty > 0 && getTcgCardSeriesById(cardId) === generation),
    )
    const result = await autoBuildTcgBattleDeck(generationCollection)
    if (!result.valid) return { ok: false, error: result.errors.join(' '), ...result }

    const generationDecks = normalizeGenerationDecks((user as any).tcgDecksByGeneration)
    const targetGenerationDeck = {
      cards: result.cards.map((card) => card.id),
      energy: generationDecks[generation]?.energy,
    }
    generationDecks[generation] = targetGenerationDeck

    await payload.update({
      collection: 'users',
      id: user.id,
      data: { tcgDecksByGeneration: generationDecks } as any,
    })

    revalidatePath('/game')
    revalidatePath('/game/tcg')
    return {
      ok: true,
      generationDecks,
      generation,
      deck: targetGenerationDeck.cards,
      cards: result.cards,
      totalCost: result.totalCost,
      costLimit: TCG_BATTLE_FORMATS.standard.deckCostLimit,
      startingEnergy: TCG_BATTLE_FORMATS.standard.startingEnergy,
    }
  } catch (error) {
    console.error('[TCG Decks] Failed to auto-build deck.', error)
    return { ok: false, error: error instanceof Error ? error.message : 'Unable to auto-build deck.' }
  }
}

interface NormalizedParams {
  allowedSetIds?: string[]
  allowedPokemonIds?: number[]
  rarityModifier: number
  qty: number
  bonusThreshold: number
}

export async function runTestTcgDrawAction(
  _prevState: DrawActionState,
  formData: FormData,
): Promise<DrawActionState> {
  try {
    const payload = await getPayload({ config })
    const { user } = await payload.auth({ headers: await headers() })

    if (!user) {
      return {
        ok: false,
        error: 'You must be logged in to perform this action.',
      }
    }

    if (!user.isAdmin) {
      return {
        ok: false,
        error: 'Unauthorized: Admin access required.',
      }
    }

    const params = normalizeFormData(formData)
    const result = await drawRandomTcgCard(params)

    revalidatePath('/game/tcg')

    return {
      ok: true,
      result,
      params,
      submittedAt: new Date().toISOString(),
    }
  } catch (error) {
    console.error('[TCG Draw Action] Failed to run test draw.', error)
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unknown error triggering draw.',
    }
  }
}

function normalizeFormData(formData: FormData): CardDrawParams & NormalizedParams {
  const allowedSetIds = parseStringList(formData.get('allowedSetIds'))
  const allowedPokemonIds = parseNumberList(formData.get('allowedPokemonIds'))
  const qty = clampInt(formData.get('qty'), 1, 20, 1)
  const rarityModifier = clampNumber(formData.get('rarityModifier'), -1, 1, 0)
  const bonusThreshold = clampNumber(formData.get('bonusThreshold'), 0, 1, 0.1)

  return {
    allowedSetIds,
    allowedPokemonIds,
    qty,
    rarityModifier,
    bonusThreshold,
  }
}

function parseStringList(value: FormDataEntryValue | null): string[] | undefined {
  if (!value) return undefined
  const list = value
    .toString()
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  return list.length > 0 ? list : undefined
}

function parseNumberList(value: FormDataEntryValue | null): number[] | undefined {
  if (!value) return undefined
  const list = value
    .toString()
    .split(',')
    .map((item) => Number.parseInt(item.trim(), 10))
    .filter((num) => Number.isFinite(num))
  return list.length > 0 ? list : undefined
}

function clampInt(
  value: FormDataEntryValue | null,
  min: number,
  max: number,
  fallback: number,
): number {
  const parsed = Number.parseInt((value ?? '').toString(), 10)
  if (!Number.isFinite(parsed)) return fallback
  return clampNumber(parsed, min, max, fallback)
}

function clampNumber(
  value: FormDataEntryValue | number | null,
  min: number,
  max: number,
  fallback: number,
): number {
  const parsed = typeof value === 'number' ? value : Number.parseFloat((value ?? '').toString())
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

export interface DuplicateRedistributionResult {
  ok: boolean
  error?: string
  pokedollarsAdded?: number
  cardsRemoved?: number
  summary?: any // RewardSummary compatible
}

export async function redistributeDuplicateCards(
  cardId: string,
  clientActionId: string,
): Promise<DuplicateRedistributionResult> {
  const { tcgRarityPokedollarValues } = await import('@/data/tcg-rarity')
  const { getTcgCardById } = await import('@/utilities/tcg/tcg')

  try {
    const payload = await getPayload({ config })
    const { user } = await payload.auth({ headers: await headers() })

    if (!user) {
      return { ok: false, error: 'You must be logged in.' }
    }
    if (!clientActionId) return { ok: false, error: 'Missing action identifier' }

    const result = await runEconomyAction<DuplicateRedistributionResult>(
      { userId: user.id, action: 'redistribute-tcg-duplicates', requestId: clientActionId, payload },
      async ({ req }) => {
    const freshUser = await payload.findByID({ collection: 'users', id: user.id, req })

    const inventory = await getUserInventoryMap(payload as any, user.id, { req })
    if (!hasCardCrystalizer(inventory)) {
      return { ok: false, error: 'Card Redistribution Box required.' }
    }

    const cardsMap = await getUserTcgMap(payload as any, user.id, { req })
    const currentQty = cardsMap[cardId] || 0

    if (currentQty <= 1) {
      return { ok: false, error: 'No duplicate copies to send to HQ.' }
    }

    // Get card definition for rarity
    const cardDef = getTcgCardById(cardId)
    if (!cardDef) {
      return { ok: false, error: 'Card definition not found.' }
    }

    const removeQty = currentQty - 1
    const rarity = cardDef.rarity || 'Common'
    const pokedollarValue = tcgRarityPokedollarValues[rarity] || 5
    const totalPokedollars = removeQty * pokedollarValue

    // Update TCG entry locally
    cardsMap[cardId] = 1 // Keep 1 copy

    const tasks = await getUserCompletedTasksMap(payload, user.id, { req })
    const payout = splitMomBankPayout(freshUser, (tasks[MOM_BANK_TASK_ID]?.count ?? 0) > 0, totalPokedollars)
    // Add currency locally
    const currentCurrency = freshUser.currency || {}
    const updatedCurrency = {
      ...currentCurrency,
      pokedollars: (currentCurrency.pokedollars || 0) + payout.walletPayout,
    }

    const { incrementDailyTaskProgress } = await import('@/utilities/tasks/daily-progress')

    await setUserTcgMap(payload as any, user.id, cardsMap, { req })
    await payload.update({
      collection: 'users',
      id: user.id,
      data: {
        currency: updatedCurrency,
        ...(payout.saved > 0 ? { momBank: payout.bank } : {}),
      },
      req,
    })

    // Explicit Daily Progress Tracking
    await incrementDailyTaskProgress(
      user.id,
      'daily_crystalize',
      removeQty,
      undefined,
      { payload, req },
    )

    // Construct RewardSummary-like object for the UI
    const summary = {
      xp: 0,
      items: [],
      pokemon: [],
      currency: [{ type: 'pokedollars', quantity: payout.walletPayout }],
      ...(payout.saved > 0 ? { notices: [momBankDepositNotice(payout.saved)] } : {}),
      cards: [],
      tasksCompleted: [],
    }

    return {
      ok: true,
      pokedollarsAdded: payout.walletPayout,
      cardsRemoved: removeQty,
      summary,
    }
      },
    )
    revalidatePath('/game/tcg')
    return result
  } catch (error) {
    console.error('[Duplicate Redistribution Action] Error:', error)
    return {
      ok: false,
      error: error instanceof Error ? error.message : getEconomyActionErrorMessage(error),
    }
  }
}

export async function redistributeAllDuplicateCards(
  clientActionId: string,
): Promise<DuplicateRedistributionResult> {
  const { tcgRarityPokedollarValues } = await import('@/data/tcg-rarity')
  const { getTcgCardById } = await import('@/utilities/tcg/tcg')

  try {
    const payload = await getPayload({ config })
    const { user } = await payload.auth({ headers: await headers() })
    if (!user) return { ok: false, error: 'You must be logged in.' }
    if (!clientActionId) return { ok: false, error: 'Missing action identifier' }

    return await runEconomyAction<DuplicateRedistributionResult>(
      { userId: user.id, action: 'redistribute-all-tcg-duplicates', requestId: clientActionId, payload },
      async ({ req }) => {
        const freshUser = await payload.findByID({ collection: 'users', id: user.id, req })
        const guildProgress = (freshUser as any).guilds?.[UNDERGROUND_SOCIETY_GUILD_ID]
        if ((guildProgress?.rank || 0) < 3) {
          return { ok: false, error: 'Bulk HQ transfers require Underground Society Rank 3.' }
        }
        const inventory = await getUserInventoryMap(payload as any, user.id, { req })
        if (!hasCardCrystalizer(inventory)) {
          return { ok: false, error: 'Card Redistribution Box required.' }
        }
        const cardsMap = await getUserTcgMap(payload as any, user.id, { req })
        let cardsRemoved = 0
        let totalPokedollars = 0
        for (const [cardId, currentQty] of Object.entries(cardsMap)) {
          if (currentQty <= 1) continue
          const cardDef = getTcgCardById(cardId)
          if (!cardDef) continue
          const removeQty = currentQty - 1
          const rarity = cardDef.rarity || 'Common'
          cardsMap[cardId] = 1
          cardsRemoved += removeQty
          totalPokedollars += removeQty * (tcgRarityPokedollarValues[rarity] || 5)
        }
        if (cardsRemoved === 0) return { ok: false, error: 'No duplicate copies to send to HQ.' }

        const tasks = await getUserCompletedTasksMap(payload, user.id, { req })
        const payout = splitMomBankPayout(freshUser, (tasks[MOM_BANK_TASK_ID]?.count ?? 0) > 0, totalPokedollars)
        await setUserTcgMap(payload as any, user.id, cardsMap, { req })
        await payload.update({
          collection: 'users',
          id: user.id,
          data: {
            currency: {
              ...(freshUser.currency || {}),
              pokedollars: (freshUser.currency?.pokedollars || 0) + payout.walletPayout,
            },
            ...(payout.saved > 0 ? { momBank: payout.bank } : {}),
          },
          req,
        })
        const { incrementDailyTaskProgress } = await import('@/utilities/tasks/daily-progress')
        await incrementDailyTaskProgress(user.id, 'daily_crystalize', cardsRemoved, undefined, { payload, req })
        return {
          ok: true,
          pokedollarsAdded: payout.walletPayout,
          cardsRemoved,
          summary: {
            xp: 0,
            items: [],
            pokemon: [],
            currency: [{ type: 'pokedollars', quantity: payout.walletPayout }],
            ...(payout.saved > 0 ? { notices: [momBankDepositNotice(payout.saved)] } : {}),
            cards: [],
            tasksCompleted: [],
          },
        }
      },
    )
  } catch (error) {
    console.error('[Bulk Duplicate Redistribution Action] Error:', error)
    return {
      ok: false,
      error: error instanceof Error ? error.message : getEconomyActionErrorMessage(error),
    }
  }
}

/** Backwards-compatible alias for callers that still use the old action name. */
export const crystallizeDuplicates = redistributeDuplicateCards
