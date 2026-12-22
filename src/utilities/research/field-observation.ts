import type {
  FieldObservationGlobalPokemonEvent,
  FieldObservationPokemonPoolEntry,
  FieldObservationSettings,
  FieldObservationTimeRange,
} from '@/data/games/field-observation/types'
import {
  calculatePokemonContentSkillXpWithModifier,
  getAveragePokemonBaseExperienceXpModifier,
} from '@/data/skills/xp'
import { getPokemonForm, getPokemonSpecies } from '@/utilities/pokemon/pokedex'
import { rollPokemonGender, type PokemonGender } from '@/utilities/pokemon/gender'
import type { Reward } from '@/data/types'
import type { PokemonRarityId } from '@/utilities/pokemon/rarity-effects'
import {
  FIELD_OBSERVATION_ZONE_END,
  FIELD_OBSERVATION_ZONE_START,
  getFieldObservationSpawnPosition,
  getFieldObservationSpawnTypes,
} from './field-observation-visuals'

type NormalizedFieldObservationPoolEntry = Required<
  Omit<FieldObservationPokemonPoolEntry, 'requirements'>
>

export type FieldObservationMovement =
  | 'still'
  | 'left-to-right'
  | 'right-to-left'
  | 'up'
  | 'down'

export type FieldObservationSizeVariant = 'normal' | 'large' | 'small'
export type FieldObservationQuestionMode = 'count-survey' | 'observation'
export type FieldObservationSurveyFocus =
  | 'standard'
  | 'count-survey'
  | 'material-survey'
  | 'berry-survey'
  | 'salvage-survey'
  | 'swarm-survey'
  | 'rare-trace'

export type FieldObservationCollectibleKind =
  | 'material'
  | 'nut'
  | 'berry'
  | 'broken-ball'
  | 'item'
  | 'egg'

export interface FieldObservationSpawn {
  id: string
  speciesId: number
  formId: string
  name: string
  level: number
  startMs: number
  durationMs: number
  x: number
  y: number
  scale: number
  movement: FieldObservationMovement
  sizeVariant: FieldObservationSizeVariant
  shiny: boolean
  gender: PokemonGender
  hidden: boolean
  wave: number
  event: 'rustle' | 'flash' | null
}

export interface FieldObservationQuestionOption {
  id: string
  label: string
  speciesId?: number
  formId?: string
  pairSpeciesIds?: [number, number]
}

export interface FieldObservationQuestion {
  id: string
  type: string
  prompt: string
  options: FieldObservationQuestionOption[]
  visualClues?: true
}

export interface FieldObservationAvailablePokemon {
  speciesId: number
  formId: string
  name: string
}

export interface FieldObservationPublicCollectibleDrop {
  id: string
  itemId: string
  label: string
  kind: FieldObservationCollectibleKind
  rarity?: PokemonRarityId | string | null
  startMs: number
  durationMs: number
  x: number
  y: number
}

export interface FieldObservationPrivateCollectibleDrop extends FieldObservationPublicCollectibleDrop {
  reward: Reward
}

export interface FieldObservationPublicRoundData {
  gameType: 'field-observation'
  observationDurationMs: number
  answerDurationMs: number
  difficulty: number
  surveyFocus: FieldObservationSurveyFocus
  spawns: FieldObservationSpawn[]
  availablePokemon: FieldObservationAvailablePokemon[]
  collectibleDrops: FieldObservationPublicCollectibleDrop[]
  collectedDropIds?: string[]
  question: FieldObservationQuestion
}

export interface FieldObservationRewardSubject {
  speciesId: number
  formId: string
  level: number
  baseExperience?: number
  pokemonResearchXp: number
}

export function rollFieldObservationVariantSubject(
  settings: FieldObservationSettings,
  random: RandomFn = Math.random,
): FieldObservationRewardSubject | undefined {
  const pool = normalizePool(settings.pokemonPool)
  if (!pool.length) return undefined
  const { speciesId, formId } = pickWeighted(pool, random)
  const form = getPokemonForm(formId) || getPokemonSpecies(speciesId)
  return {
    speciesId,
    formId,
    level: rollLevel(settings.levelRange.min, settings.levelRange.max, random),
    baseExperience: form?.base_experience,
    pokemonResearchXp: 1,
  }
}

export interface FieldObservationPrivateRoundData {
  correctOptionId: string
  questionType: string
  countAnswer?: Record<string, number>
  rewardSubjects: FieldObservationRewardSubject[]
  surveyFocus: FieldObservationSurveyFocus
  collectibleDrops: FieldObservationPrivateCollectibleDrop[]
  collectedDropIds?: string[]
}

export interface FieldObservationSpawnModifiers {
  spawnCountMultiplier?: number
  shinyChanceMultiplier?: number
  hiddenChanceMultiplier?: number
  eventChanceMultiplier?: number
}

export const FIELD_OBSERVATION_COUNT_SPECIES_LIMIT = 6

export interface GeneratedFieldObservationRound {
  publicRoundData: FieldObservationPublicRoundData
  privateRoundData: FieldObservationPrivateRoundData
}

interface QuestionCandidate {
  question: FieldObservationQuestion
  correctOptionId: string
  rewardSpeciesIds: number[]
}

type RandomFn = () => number

const TYPE_NAMES = [
  'Normal',
  'Fire',
  'Water',
  'Electric',
  'Grass',
  'Ice',
  'Fighting',
  'Poison',
  'Ground',
  'Flying',
  'Psychic',
  'Bug',
  'Rock',
  'Ghost',
  'Dragon',
  'Dark',
  'Steel',
  'Fairy',
]

const MOVEMENTS: FieldObservationMovement[] = [
  'still',
  'left-to-right',
  'right-to-left',
  'up',
  'down',
]

const DISTINCT_ARRIVAL_MS = 300
const DISTINCT_DURATION_MS = 500
const DISTINCT_OVERLAP_MS = 400
const ZONE_MARGIN = 3

export function getFieldObservationSessionSeconds(settings: FieldObservationSettings): number {
  return (
    resolveFieldObservationDurationSeconds(settings.timeLimit, 60, 'max') +
    resolveFieldObservationDurationSeconds(settings.answerTimeLimit, 15, 'max')
  )
}

export function generateFieldObservationRound(
  settings: FieldObservationSettings,
  random: RandomFn = Math.random,
  options: {
    globalPokemonEvent?: FieldObservationGlobalPokemonEvent | null
    spawnModifiers?: FieldObservationSpawnModifiers
    spawnModifierResolver?: (surveyFocus: FieldObservationSurveyFocus) => FieldObservationSpawnModifiers
    kidModeQuestion?: boolean
    questionMode?: FieldObservationQuestionMode
  } = {},
): GeneratedFieldObservationRound {
  const difficulty = clampInteger(settings.difficulty || 1, 1, 10)
  const observationDurationMs =
    resolveFieldObservationDurationSeconds(settings.timeLimit, 60, 'roll', random) * 1000
  const answerDurationMs =
    resolveFieldObservationDurationSeconds(settings.answerTimeLimit, 15, 'roll', random) * 1000
  const pool = normalizePool(settings.pokemonPool)
  const surveyFocus = options.questionMode === 'count-survey' && !options.kidModeQuestion
    ? 'count-survey'
    : pickSurveyFocus(random, options.questionMode === undefined)
  const countSurveyPool =
    surveyFocus === 'count-survey'
      ? limitCountSurveyPool(pool, options.globalPokemonEvent, random)
      : pool
  const globalPokemonEvent =
    surveyFocus === 'count-survey' && options.globalPokemonEvent
      ? {
          ...options.globalPokemonEvent,
          formId:
            countSurveyPool.find(
              (entry) => entry.speciesId === options.globalPokemonEvent?.speciesId,
            )?.formId || options.globalPokemonEvent.formId,
        }
      : options.globalPokemonEvent
  const spawnModifiers = options.spawnModifierResolver
    ? options.spawnModifierResolver(surveyFocus)
    : options.spawnModifiers
  let spawns = [
    ...generateSpawns(
      settings,
      countSurveyPool,
      difficulty,
      observationDurationMs,
      surveyFocus,
      random,
      spawnModifiers,
    ),
    ...generateGlobalPokemonSpawns(
      settings,
      observationDurationMs,
      globalPokemonEvent,
      random,
    ),
  ].sort((a, b) => a.startMs - b.startMs)
  if (options.kidModeQuestion) {
    spawns = ensureUniqueMostAppeared(spawns)
  }
  const selected = options.kidModeQuestion
    ? buildKidModeMostAppearedQuestion(spawns)
    : surveyFocus === 'count-survey'
      ? buildCountSurveyQuestion(spawns)
      : buildStandardQuestion(spawns, pool, random)
  const rewardSubjects = buildRewardSubjects(spawns)
  // Shuffle once at round creation; scoring still uses the original option ID.
  const answerOptions = [...selected.question.options]
  for (let index = answerOptions.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    const option = answerOptions[index]
    answerOptions[index] = answerOptions[other]
    answerOptions[other] = option
  }

  return {
    publicRoundData: {
      gameType: 'field-observation',
      observationDurationMs,
      answerDurationMs,
      difficulty,
      surveyFocus,
      spawns,
      availablePokemon: buildAvailablePokemon(countSurveyPool, spawns),
      collectibleDrops: [],
      question: { ...selected.question, options: answerOptions, visualClues: true },
    },
    privateRoundData: {
      correctOptionId: selected.correctOptionId,
      questionType: selected.question.type,
      countAnswer:
        surveyFocus === 'count-survey'
          ? buildCountAnswer(spawns, countSurveyPool)
          : undefined,
      rewardSubjects,
      surveyFocus,
      collectibleDrops: [],
    },
  }
}

function generateGlobalPokemonSpawns(
  settings: FieldObservationSettings,
  observationDurationMs: number,
  event: FieldObservationGlobalPokemonEvent | null | undefined,
  random: RandomFn,
): FieldObservationSpawn[] {
  if (!event || observationDurationMs <= 0) return []

  const formId = event.formId || event.speciesId.toString()
  const formData = getPokemonForm(formId) || getPokemonSpecies(event.speciesId)
  const durationMs = Math.min(
    Math.round(randomRange(2800, 4200, random)),
    Math.max(1000, observationDurationMs - 800),
  )
  const latestStart = Math.max(0, observationDurationMs - durationMs - 500)

  return [
    {
      id: `global-${event.id}`,
      speciesId: event.speciesId,
      formId,
      name: formData?.name || `Pokemon #${event.speciesId}`,
      level: rollLevel(settings.levelRange.min, settings.levelRange.max, random),
      startMs: Math.round(randomRange(500, latestStart, random)),
      durationMs,
      x: Math.round(randomRange(12, 78, random)),
      y: Math.round(randomRange(14, 68, random)),
      scale: Number(randomRange(1.08, 1.24, random).toFixed(2)),
      movement: MOVEMENTS[Math.floor(random() * MOVEMENTS.length)],
      sizeVariant: 'large',
      shiny: false,
      gender: rollPokemonGender(event.speciesId, random),
      hidden: false,
      wave: 0,
      event: 'flash',
    },
  ]
}

export function isFieldObservationAnswerCorrect(
  privateRoundData: FieldObservationPrivateRoundData | undefined,
  answer: unknown,
): boolean {
  if (!privateRoundData) return false
  if (privateRoundData.questionType === 'count-survey') {
    return isFieldObservationCountAnswerCorrect(privateRoundData.countAnswer, answer)
  }
  return String(answer) === privateRoundData.correctOptionId
}

export function calculateFieldObservationSkillXp(
  contentLevel: number,
  outcomeModifier = 1,
  pokemonBaseExperienceModifier = 1,
): number {
  return calculatePokemonContentSkillXpWithModifier(
    'researching',
    contentLevel,
    pokemonBaseExperienceModifier,
    outcomeModifier,
  )
}

export function getFieldObservationCollectedItemXpModifier(collectedItemCount: number): number {
  const safeCount = Math.max(0, Math.floor(collectedItemCount || 0))
  return 1 + Math.min(0.4, safeCount * 0.04)
}

export function getFieldObservationBaseExperienceXpModifier(
  subjects: FieldObservationRewardSubject[],
): number {
  return getAveragePokemonBaseExperienceXpModifier(
    subjects.map((subject) => subject.baseExperience),
  )
}

export function getFieldObservationSkillXpLevel(
  subjects: FieldObservationRewardSubject[],
  fallbackRange?: { min: number; max: number },
): number {
  if (subjects.length > 0) {
    const total = subjects.reduce((sum, subject) => sum + (subject.level || 1), 0)
    return Math.round(total / subjects.length)
  }

  if (fallbackRange) {
    return Math.round((fallbackRange.min + fallbackRange.max) / 2)
  }

  return 1
}

function resolveFieldObservationDurationSeconds(
  value: number | FieldObservationTimeRange | undefined,
  fallback: number,
  mode: 'roll' | 'max',
  random: RandomFn = Math.random,
): number {
  if (typeof value === 'number') return Math.max(5, value)
  if (!value || typeof value !== 'object') return Math.max(5, fallback)

  const min = Math.max(5, Math.floor(value.min))
  const max = Math.max(min, Math.floor(value.max))
  if (mode === 'max') return max
  return Math.floor(random() * (max - min + 1)) + min
}

function normalizePool(pool: FieldObservationPokemonPoolEntry[]): NormalizedFieldObservationPoolEntry[] {
  return pool
    .filter((entry) => entry.speciesId > 0 && entry.weight > 0)
    .map((entry) => ({
      speciesId: entry.speciesId,
      formId: entry.formId || entry.speciesId.toString(),
      weight: entry.weight,
    }))
}

function limitCountSurveyPool(
  pool: NormalizedFieldObservationPoolEntry[],
  globalPokemonEvent: FieldObservationGlobalPokemonEvent | null | undefined,
  random: RandomFn,
): NormalizedFieldObservationPoolEntry[] {
  const entriesBySpecies = new Map<number, NormalizedFieldObservationPoolEntry[]>()
  for (const entry of pool) {
    const entries = entriesBySpecies.get(entry.speciesId) || []
    entries.push(entry)
    entriesBySpecies.set(entry.speciesId, entries)
  }

  const selected: NormalizedFieldObservationPoolEntry[] = []
  const eventSpeciesId = globalPokemonEvent?.speciesId
  const eventFormId = globalPokemonEvent?.formId
  const eventEntries =
    eventSpeciesId === undefined ? undefined : entriesBySpecies.get(eventSpeciesId)

  if (eventSpeciesId !== undefined && eventEntries) {
    selected.push(
      eventEntries.find((entry) => entry.formId === eventFormId) ||
        eventEntries[0],
    )
    entriesBySpecies.delete(eventSpeciesId)
  }

  const reservedSpeciesCount = eventSpeciesId !== undefined && !eventEntries ? 1 : 0
  const regularSpeciesLimit = Math.max(
    0,
    FIELD_OBSERVATION_COUNT_SPECIES_LIMIT - reservedSpeciesCount,
  )

  while (selected.length < regularSpeciesLimit + (eventEntries ? 1 : 0)) {
    const candidates = Array.from(entriesBySpecies.values()).map((entries) => ({
      entry: entries.reduce((best, current) =>
        current.weight > best.weight ? current : best,
      ),
      weight: entries.reduce((total, entry) => total + entry.weight, 0),
    }))
    if (candidates.length === 0) break

    const selectedCandidate = pickWeighted(
      candidates.map(({ entry, weight }) => ({ ...entry, weight })),
      random,
    )
    selected.push(selectedCandidate)
    entriesBySpecies.delete(selectedCandidate.speciesId)
  }

  return selected
}

function buildAvailablePokemon(
  pool: NormalizedFieldObservationPoolEntry[],
  spawns: FieldObservationSpawn[] = [],
): FieldObservationAvailablePokemon[] {
  const seen = new Set<string>()
  const available: FieldObservationAvailablePokemon[] = []

  const entries = [
    ...pool.map((entry) => ({
      speciesId: entry.speciesId,
      formId: entry.formId,
    })),
    ...spawns.map((spawn) => ({
      speciesId: spawn.speciesId,
      formId: spawn.formId,
    })),
  ]

  for (const entry of entries) {
    const key = getCountAnswerKey(entry.speciesId, entry.formId)
    if (seen.has(key)) continue
    seen.add(key)
    const formData = getPokemonForm(entry.formId) || getPokemonSpecies(entry.speciesId)
    available.push({
      speciesId: entry.speciesId,
      formId: entry.formId,
      name: formData?.name || `Pokemon #${entry.speciesId}`,
    })
  }

  return available
}

function generateSpawns(
  settings: FieldObservationSettings,
  pool: NormalizedFieldObservationPoolEntry[],
  difficulty: number,
  observationDurationMs: number,
  surveyFocus: FieldObservationSurveyFocus,
  random: RandomFn,
  modifiers: FieldObservationSpawnModifiers = {},
): FieldObservationSpawn[] {
  const spawnMultiplier =
    surveyFocus === 'swarm-survey' ? 1.35 : surveyFocus === 'rare-trace' ? 0.78 : 1
  const spawnCount = Math.max(
    5,
    Math.min(
      42,
      Math.round(
        (observationDurationMs / 1000) *
          (0.3 + difficulty * 0.06) *
          spawnMultiplier *
          clampNumber(modifiers.spawnCountMultiplier ?? 1, 0.75, 1.1),
      ),
    ),
  )
  const durationMin = lerp(3000, 900, (difficulty - 1) / 9)
  const durationMax = lerp(4600, 1700, (difficulty - 1) / 9)
  const waveCount = Math.max(2, Math.min(8, Math.ceil(spawnCount / 3)))
  const waveMs = observationDurationMs / waveCount
  const shinyChance =
    (0.02 + difficulty * 0.006) * clampNumber(modifiers.shinyChanceMultiplier ?? 1, 0.5, 1)
  const sizeChance = 0.05 + difficulty * 0.012
  const hiddenChance =
    (0.04 + difficulty * 0.016) * clampNumber(modifiers.hiddenChanceMultiplier ?? 1, 0.75, 1.1)
  const eventChance =
    (0.08 + difficulty * 0.018) * clampNumber(modifiers.eventChanceMultiplier ?? 1, 0.75, 1.1)

  const spawns: FieldObservationSpawn[] = []
  const rareEntries = getRarestPoolEntries(pool)

  for (let i = 0; i < spawnCount; i++) {
    const entry =
      surveyFocus === 'rare-trace' && rareEntries.length > 0 && random() < 0.6
        ? rareEntries[Math.floor(random() * rareEntries.length)]
        : pickWeighted(pool, random)
    const formData = getPokemonForm(entry.formId) || getPokemonSpecies(entry.speciesId)
    const durationMs = Math.round(randomRange(durationMin, durationMax, random))
    const maxStart = Math.max(0, observationDurationMs - durationMs - 250)
    const startMs = Math.round(randomRange(0, maxStart, random))
    const wave = Math.min(waveCount - 1, Math.floor(startMs / waveMs))
    const sizeRoll = random()
    const sizeVariant: FieldObservationSizeVariant =
      sizeRoll < sizeChance / 2 ? 'large' : sizeRoll < sizeChance ? 'small' : 'normal'
    const scaleBase = sizeVariant === 'large' ? 1.2 : sizeVariant === 'small' ? 0.82 : 1
    const movement = MOVEMENTS[Math.floor(random() * MOVEMENTS.length)]

    spawns.push({
      id: `spawn-${i}`,
      speciesId: entry.speciesId,
      formId: entry.formId,
      name: formData?.name || `Pokemon #${entry.speciesId}`,
      level: rollLevel(settings.levelRange.min, settings.levelRange.max, random),
      startMs,
      durationMs,
      x: Math.round(randomRange(8, 82, random)),
      y: Math.round(randomRange(10, 72, random)),
      scale: Number((scaleBase * randomRange(0.88, 1.12, random)).toFixed(2)),
      movement,
      sizeVariant,
      shiny: random() < shinyChance,
      gender: rollPokemonGender(entry.speciesId, random),
      hidden: random() < hiddenChance,
      wave,
      event: random() < eventChance ? (random() < 0.5 ? 'rustle' : 'flash') : null,
    })
  }

  return spawns.sort((a, b) => a.startMs - b.startMs)
}

function pickSurveyFocus(random: RandomFn, allowCountSurvey: boolean): FieldObservationSurveyFocus {
  const slot = random() * (allowCountSurvey ? 1 : 0.88)
  // Preserve the relative weights of the other survey focuses by skipping Count's 12% band.
  const roll = !allowCountSurvey && slot >= 0.36 ? slot + 0.12 : slot
  if (roll < 0.36) return 'standard'
  if (allowCountSurvey && roll < 0.48) return 'count-survey'
  if (roll < 0.62) return 'material-survey'
  if (roll < 0.74) return 'berry-survey'
  if (roll < 0.86) return 'salvage-survey'
  if (roll < 0.95) return 'swarm-survey'
  return 'rare-trace'
}

function buildStandardQuestion(
  spawns: FieldObservationSpawn[],
  pool: NormalizedFieldObservationPoolEntry[],
  random: RandomFn,
): QuestionCandidate {
  const candidates = buildQuestionCandidates(spawns, pool, random)
  return candidates[Math.floor(random() * candidates.length)] || buildFallbackQuestion(spawns)
}

function buildCountSurveyQuestion(spawns: FieldObservationSpawn[]): QuestionCandidate {
  return {
    question: {
      id: 'field-count-survey',
      type: 'count-survey',
      prompt: 'Set the Pokemon counters to match what appeared.',
      options: [{ id: 'count-survey', label: 'Submit count report' }],
    },
    correctOptionId: 'count-survey',
    rewardSpeciesIds: unique(spawns.map((spawn) => spawn.speciesId)),
  }
}

function buildKidModeMostAppearedQuestion(
  spawns: FieldObservationSpawn[],
): QuestionCandidate {
  const counts = countBySpecies(spawns)
  const appearedSpecies = unique(spawns.map((spawn) => spawn.speciesId))
  const correctSpeciesId = appearedSpecies.reduce((winner, speciesId) =>
    (counts.get(speciesId) || 0) > (counts.get(winner) || 0)
      ? speciesId
      : winner,
  )

  return {
    question: {
      id: 'field-kid-most-appeared',
      type: 'kid-most-appeared',
      prompt: 'Who appeared the most?',
      options: appearedSpecies.map((speciesId) => {
        const spawn = spawns.find((entry) => entry.speciesId === speciesId)
        return {
          id: `species:${speciesId}`,
          label: getSpeciesName(speciesId),
          speciesId,
          formId: spawn?.formId || String(speciesId),
        }
      }),
    },
    correctOptionId: `species:${correctSpeciesId}`,
    rewardSpeciesIds: [correctSpeciesId],
  }
}

function ensureUniqueMostAppeared(
  spawns: FieldObservationSpawn[],
): FieldObservationSpawn[] {
  if (spawns.length === 0) return spawns

  const counts = countBySpecies(spawns)
  const highestCount = Math.max(...counts.values())
  const leaders = Array.from(counts.entries())
    .filter(([, count]) => count === highestCount)
    .map(([speciesId]) => speciesId)
  if (leaders.length <= 1) return spawns

  // Global event appearances are authored rewards, so keep them intact while
  // making the ordinary observation set produce one unambiguous answer.
  const source =
    spawns.find(
      (spawn) => leaders.includes(spawn.speciesId) && !spawn.id.startsWith('global-'),
    ) || spawns.find((spawn) => spawn.speciesId === leaders[0])
  if (!source) return spawns

  const replacementIndex = spawns.findIndex(
    (spawn) =>
      spawn.speciesId !== source.speciesId && !spawn.id.startsWith('global-'),
  )
  if (replacementIndex < 0) return spawns

  return spawns.map((spawn, index) =>
    index === replacementIndex
      ? {
          ...spawn,
          speciesId: source.speciesId,
          formId: source.formId,
          name: source.name,
          shiny: source.shiny,
          gender: source.gender,
        }
      : spawn,
  )
}

function buildCountAnswer(
  spawns: FieldObservationSpawn[],
  pool: NormalizedFieldObservationPoolEntry[],
): Record<string, number> {
  const expected: Record<string, number> = {}
  for (const entry of pool) {
    expected[getCountAnswerKey(entry.speciesId, entry.formId)] = 0
  }
  for (const spawn of spawns) {
    const key = getCountAnswerKey(spawn.speciesId, spawn.formId)
    expected[key] = (expected[key] || 0) + 1
  }
  return expected
}

function isFieldObservationCountAnswerCorrect(
  expected: Record<string, number> | undefined,
  answer: unknown,
): boolean {
  if (!expected || !answer || typeof answer !== 'object') return false
  const payload = answer as { type?: unknown; counts?: unknown }
  if (payload.type !== 'count-survey' || !payload.counts || typeof payload.counts !== 'object') {
    return false
  }

  const submitted = payload.counts as Record<string, unknown>
  const expectedMatches = Object.entries(expected).every(([key, count]) => {
    const value = submitted[key] ?? 0
    return typeof value === 'number' && Number.isInteger(value) && value === count
  })
  if (!expectedMatches) return false

  return Object.entries(submitted).every(([key, value]) => {
    if (key in expected) return true
    return typeof value === 'number' && Number.isInteger(value) && value === 0
  })
}

function getCountAnswerKey(speciesId: number, formId: string) {
  return `${speciesId}:${formId}`
}

function buildQuestionCandidates(
  spawns: FieldObservationSpawn[],
  pool: NormalizedFieldObservationPoolEntry[],
  random: RandomFn,
): QuestionCandidate[] {
  const candidates: QuestionCandidate[] = []
  const counts = countBySpecies(spawns)
  const appearedSpecies = unique(spawns.map((spawn) => spawn.speciesId))
  const poolSpecies = unique(pool.map((entry) => entry.speciesId))

  add(candidates, numberQuestion('total-count', 'How many Pokemon appeared in total?', spawns.length, spawns.length))

  for (const speciesId of appearedSpecies) {
    add(
      candidates,
      numberQuestion(
        'count-species',
        `How many ${getSpeciesName(speciesId)} appeared?`,
        counts.get(speciesId) || 0,
        spawns.length,
        [speciesId],
      ),
    )
  }

  add(candidates, speciesPredicateQuestion('exactly-once', 'Which Pokemon appeared exactly once?', poolSpecies, (id) => (counts.get(id) || 0) === 1))
  add(candidates, speciesPredicateQuestion('more-than-once', 'Which Pokemon appeared more than once?', poolSpecies, (id) => (counts.get(id) || 0) > 1))
  add(candidates, speciesPredicateQuestion('did-not-appear', 'Which Pokemon did not appear?', poolSpecies, (id) => !counts.has(id)))
  add(candidates, sameCountPairQuestion(appearedSpecies, counts))
  add(candidates, uniqueSpeciesByCountQuestion('most-appeared', 'Which Pokemon appeared the most?', appearedSpecies, counts, 'max'))
  add(candidates, uniqueSpeciesByCountQuestion('least-appeared', 'Which Pokemon appeared the least?', appearedSpecies, counts, 'min'))
  add(candidates, rarestAppearedYesNoQuestion(pool, counts))

  add(candidates, speciesPredicateQuestion('shiny-species', 'Which Pokemon was shiny?', poolSpecies, (id) => spawns.some((spawn) => spawn.speciesId === id && spawn.shiny)))
  add(candidates, numberQuestion('shiny-count', 'How many shiny Pokemon appeared?', spawns.filter((spawn) => spawn.shiny).length, Math.max(3, spawns.length)))
  addGenderQuestionCandidates(candidates, spawns, poolSpecies, random)
  add(candidates, speciesPredicateQuestion('large-species', 'Which Pokemon looked unusually large?', poolSpecies, (id) => spawns.some((spawn) => spawn.speciesId === id && spawn.sizeVariant === 'large')))
  add(candidates, speciesPredicateQuestion('small-species', 'Which Pokemon looked unusually small?', poolSpecies, (id) => spawns.some((spawn) => spawn.speciesId === id && spawn.sizeVariant === 'small')))
  add(candidates, speciesPredicateQuestion('alternate-form', 'Which Pokemon appeared in a different form?', poolSpecies, (id) => spawns.some((spawn) => spawn.speciesId === id && spawn.formId !== String(spawn.speciesId))))
  add(candidates, speciesPredicateQuestion('hidden-species', 'Which Pokemon was obscured?', poolSpecies, (id) => spawns.some((spawn) => spawn.speciesId === id && spawn.hidden)))

  add(candidates, firstLastQuestion('first-appeared', 'Which Pokemon appeared first?', spawns, 'first'))
  add(candidates, firstLastQuestion('last-appeared', 'Which Pokemon appeared last?', spawns, 'last'))
  add(candidates, afterSpeciesQuestion(spawns))
  if (spawns.every((spawn, index) => index === 0 || spawn.startMs - spawns[index - 1].startMs >= DISTINCT_ARRIVAL_MS)) {
    add(candidates, speciesPredicateQuestion('twice-in-row', 'Which Pokemon appeared twice in a row?', appearedSpecies, (id) => hasConsecutiveAppearance(spawns, id)))
  }
  add(candidates, uniqueSpeciesBySpawnMetric('longest-visible', 'Which Pokemon stayed visible the longest?', spawns, (spawn) => spawn.durationMs, 'max'))
  add(candidates, uniqueSpeciesBySpawnMetric('shortest-visible', 'Which Pokemon stayed visible the shortest time?', spawns, (spawn) => spawn.durationMs, 'min'))

  add(candidates, sideQuestion(spawns, appearedSpecies, 'x'))
  add(candidates, sideQuestion(spawns, appearedSpecies, 'y'))
  add(candidates, movementQuestion(spawns, appearedSpecies, random))
  add(candidates, regionQuestion(spawns, appearedSpecies, random))

  add(candidates, mostCommonTypeQuestion(spawns))
  add(candidates, typeAppearedQuestion(spawns, random))

  add(candidates, appearedTogetherQuestion(appearedSpecies, spawns))
  add(candidates, speciesPredicateQuestion('after-event', 'Which Pokemon appeared with a rustle or flash?', poolSpecies, (id) => spawns.some((spawn) => spawn.speciesId === id && spawn.event !== null)))

  return candidates
}

function add(candidates: QuestionCandidate[], candidate: QuestionCandidate | null) {
  if (candidate && candidate.question.options.length >= 2) candidates.push(candidate)
}

function addGenderQuestionCandidates(
  candidates: QuestionCandidate[],
  spawns: FieldObservationSpawn[],
  poolSpecies: number[],
  random: RandomFn,
) {
  const genderDifferenceSpecies = poolSpecies.filter(hasGenderDifferences)
  if (genderDifferenceSpecies.length === 0) return

  add(
    candidates,
    speciesPredicateQuestion(
      'female-species',
      'Which Pokemon appeared as female?',
      genderDifferenceSpecies,
      (id) => spawns.some((spawn) => spawn.speciesId === id && spawn.gender === 'female'),
    ),
  )
  add(
    candidates,
    speciesPredicateQuestion(
      'male-species',
      'Which Pokemon appeared as male?',
      genderDifferenceSpecies,
      (id) => spawns.some((spawn) => spawn.speciesId === id && spawn.gender === 'male'),
    ),
  )

  const appearedGenderDifferenceSpecies = genderDifferenceSpecies.filter((id) =>
    spawns.some((spawn) => spawn.speciesId === id),
  )
  if (appearedGenderDifferenceSpecies.length === 0) return

  const speciesId =
    appearedGenderDifferenceSpecies[Math.floor(random() * appearedGenderDifferenceSpecies.length)]
  const speciesSpawns = spawns.filter((spawn) => spawn.speciesId === speciesId)
  const femaleCount = speciesSpawns.filter((spawn) => spawn.gender === 'female').length
  const maleCount = speciesSpawns.filter((spawn) => spawn.gender === 'male').length

  add(
    candidates,
    numberQuestion(
      'female-count-species',
      `How many female ${getSpeciesName(speciesId)} appeared?`,
      femaleCount,
      speciesSpawns.length,
      [speciesId],
    ),
  )
  add(
    candidates,
    numberQuestion(
      'male-count-species',
      `How many male ${getSpeciesName(speciesId)} appeared?`,
      maleCount,
      speciesSpawns.length,
      [speciesId],
    ),
  )
  add(candidates, genderMajorityQuestion(speciesId, femaleCount, maleCount))
}

function genderMajorityQuestion(
  speciesId: number,
  femaleCount: number,
  maleCount: number,
): QuestionCandidate {
  const correct = femaleCount > maleCount ? 'female' : maleCount > femaleCount ? 'male' : 'same'

  return {
    question: {
      id: 'field-gender-majority-species',
      type: 'gender-majority-species',
      prompt: `Were there more male or female ${getSpeciesName(speciesId)}?`,
      options: [
        { id: 'gender:male', label: 'Male' },
        { id: 'gender:female', label: 'Female' },
        { id: 'gender:same', label: 'Same' },
      ],
    },
    correctOptionId: `gender:${correct}`,
    rewardSpeciesIds: [speciesId],
  }
}

function numberQuestion(
  type: string,
  prompt: string,
  correct: number,
  maxValue: number,
  rewardSpeciesIds: number[] = [],
): QuestionCandidate {
  const values = new Set<number>([correct])
  let offset = 1
  while (values.size < 4 && (correct - offset >= 0 || correct + offset <= maxValue + 2)) {
    if (correct - offset >= 0) values.add(correct - offset)
    if (correct + offset <= maxValue + 2) values.add(correct + offset)
    offset += 1
  }

  const options = Array.from(values)
    .slice(0, 4)
    .sort((a, b) => a - b)
    .map((value) => ({
      id: `number:${value}`,
      label: value.toString(),
    }))

  return {
    question: {
      id: `field-${type}`,
      type,
      prompt,
      options,
    },
    correctOptionId: `number:${correct}`,
    rewardSpeciesIds,
  }
}

function speciesPredicateQuestion(
  type: string,
  prompt: string,
  speciesIds: number[],
  predicate: (speciesId: number) => boolean,
): QuestionCandidate | null {
  const correct = speciesIds.filter(predicate)
  const incorrect = speciesIds.filter((id) => !predicate(id))
  if (correct.length === 0 || incorrect.length === 0) return null

  const correctId = correct[0]
  const optionIds = unique([correctId, ...incorrect]).slice(0, 4)
  return speciesQuestion(type, prompt.replace(/^Which Pokemon/, 'Which of these Pokemon'), correctId, optionIds)
}

function speciesQuestion(
  type: string,
  prompt: string,
  correctSpeciesId: number,
  optionSpeciesIds: number[],
): QuestionCandidate | null {
  const optionIds = unique([correctSpeciesId, ...optionSpeciesIds]).slice(0, 4)
  if (optionIds.length < 2) return null

  return {
    question: {
      id: `field-${type}`,
      type,
      prompt,
      options: optionIds.map((speciesId) => ({
        id: `species:${speciesId}`,
        label: getSpeciesName(speciesId),
        speciesId,
      })),
    },
    correctOptionId: `species:${correctSpeciesId}`,
    rewardSpeciesIds: [correctSpeciesId],
  }
}

function sameCountPairQuestion(speciesIds: number[], counts: Map<number, number>): QuestionCandidate | null {
  const pairs = getPairs(speciesIds)
  const correctPairs = pairs.filter(([a, b]) => (counts.get(a) || 0) === (counts.get(b) || 0))
  const incorrectPairs = pairs.filter(([a, b]) => (counts.get(a) || 0) !== (counts.get(b) || 0))
  if (correctPairs.length === 0 || incorrectPairs.length === 0) return null
  const correct = correctPairs[0]
  const options = [correct, ...incorrectPairs].slice(0, 4)
  return pairQuestion('same-count-pair', 'Which pair appeared equally often?', correct, options)
}

function appearedTogetherQuestion(speciesIds: number[], spawns: FieldObservationSpawn[]): QuestionCandidate | null {
  const pairs = getPairs(speciesIds)
  const overlap = pairs.map(([a, b]) => ({ pair: [a, b] as [number, number], ms: maxAppearanceOverlap(spawns, a, b) }))
  const correctPairs = overlap.filter(({ ms }) => ms >= DISTINCT_OVERLAP_MS).map(({ pair }) => pair)
  const incorrectPairs = overlap.filter(({ ms }) => ms <= 0).map(({ pair }) => pair)
  if (correctPairs.length === 0 || incorrectPairs.length === 0) return null
  const correct = correctPairs[0]
  const options = [correct, ...incorrectPairs].slice(0, 4)
  return pairQuestion('appeared-together', 'Which pair appeared on screen together?', correct, options)
}

function pairQuestion(
  type: string,
  prompt: string,
  correctPair: [number, number],
  optionPairs: [number, number][],
): QuestionCandidate {
  const options = optionPairs.map((pair) => ({
    id: `pair:${pair[0]}-${pair[1]}`,
    label: `${getSpeciesName(pair[0])} and ${getSpeciesName(pair[1])}`,
    pairSpeciesIds: pair,
  }))

  return {
    question: {
      id: `field-${type}`,
      type,
      prompt,
      options,
    },
    correctOptionId: `pair:${correctPair[0]}-${correctPair[1]}`,
    rewardSpeciesIds: correctPair,
  }
}

function uniqueSpeciesByCountQuestion(
  type: string,
  prompt: string,
  speciesIds: number[],
  counts: Map<number, number>,
  mode: 'min' | 'max',
): QuestionCandidate | null {
  const scored = speciesIds.map((speciesId) => ({
    speciesId,
    value: counts.get(speciesId) || 0,
  }))
  const target = mode === 'max' ? Math.max(...scored.map((entry) => entry.value)) : Math.min(...scored.map((entry) => entry.value))
  const winners = scored.filter((entry) => entry.value === target)
  if (winners.length !== 1) return null
  return speciesQuestion(type, prompt, winners[0].speciesId, speciesIds)
}

function rarestAppearedYesNoQuestion(
  pool: NormalizedFieldObservationPoolEntry[],
  counts: Map<number, number>,
): QuestionCandidate | null {
  const speciesIds = unique(pool.map((entry) => entry.speciesId))
  const scored = speciesIds.map((speciesId) => ({
    speciesId,
    value: getConfiguredWeight(speciesId, pool),
  }))
  const minWeight = Math.min(...scored.map((entry) => entry.value))
  const rarest = scored.filter((entry) => entry.value === minWeight)
  if (rarest.length !== 1) return null
  const appeared = counts.has(rarest[0].speciesId)
  return yesNoQuestion(
    'rarest-appeared-yes-no',
    `Did you spot ${getSpeciesName(rarest[0].speciesId)}?`,
    appeared,
    [rarest[0].speciesId],
  )
}

function yesNoQuestion(
  type: string,
  prompt: string,
  correct: boolean,
  rewardSpeciesIds: number[] = [],
): QuestionCandidate {
  return {
    question: {
      id: `field-${type}`,
      type,
      prompt,
      options: [
        { id: 'boolean:yes', label: 'Yes' },
        { id: 'boolean:no', label: 'No' },
      ],
    },
    correctOptionId: correct ? 'boolean:yes' : 'boolean:no',
    rewardSpeciesIds,
  }
}

function firstLastQuestion(
  type: string,
  prompt: string,
  spawns: FieldObservationSpawn[],
  mode: 'first' | 'last',
): QuestionCandidate | null {
  const ordered = [...spawns].sort((a, b) => a.startMs - b.startMs)
  const target = mode === 'first' ? ordered[0] : ordered[ordered.length - 1]
  if (!target || ordered.some((spawn) =>
    spawn.speciesId !== target.speciesId && Math.abs(spawn.startMs - target.startMs) < DISTINCT_ARRIVAL_MS,
  )) return null
  return speciesQuestion(type, prompt, target.speciesId, unique(spawns.map((spawn) => spawn.speciesId)))
}

function afterSpeciesQuestion(spawns: FieldObservationSpawn[]): QuestionCandidate | null {
  const ordered = [...spawns].sort((a, b) => a.startMs - b.startMs)
  if (ordered.length < 2) return null
  const previous = ordered[0]
  const next = ordered[1]
  if (next.startMs - previous.startMs < DISTINCT_ARRIVAL_MS ||
    ordered.slice(2).some((spawn) => spawn.speciesId !== next.speciesId &&
      spawn.startMs - next.startMs < DISTINCT_ARRIVAL_MS)) return null
  return speciesQuestion(
    'after-species',
    `Which Pokemon appeared immediately after the first ${previous.name}?`,
    next.speciesId,
    unique(spawns.map((spawn) => spawn.speciesId)),
  )
}

function uniqueSpeciesBySpawnMetric(
  type: string,
  prompt: string,
  spawns: FieldObservationSpawn[],
  metric: (spawn: FieldObservationSpawn) => number,
  mode: 'min' | 'max',
): QuestionCandidate | null {
  const scored = spawns.map((spawn) => ({
    speciesId: spawn.speciesId,
    value: metric(spawn),
  }))
  const target = mode === 'max' ? Math.max(...scored.map((entry) => entry.value)) : Math.min(...scored.map((entry) => entry.value))
  const winners = unique(scored.filter((entry) => entry.value === target).map((entry) => entry.speciesId))
  if (winners.length !== 1 || scored.some((entry) =>
    entry.speciesId !== winners[0] && Math.abs(entry.value - target) < DISTINCT_DURATION_MS,
  )) return null
  return speciesQuestion(type, prompt, winners[0], unique(spawns.map((spawn) => spawn.speciesId)))
}

function movementQuestion(
  spawns: FieldObservationSpawn[],
  speciesIds: number[],
  random: RandomFn,
): QuestionCandidate | null {
  const movements = MOVEMENTS.filter(
    (movement) =>
      movement !== 'still' &&
      spawns.some((spawn) => spawn.movement === movement) &&
      spawns.some((spawn) => spawn.movement !== movement),
  )
  if (movements.length === 0) return null
  const movement = movements[Math.floor(random() * movements.length)]
  return speciesPredicateQuestion(
    'movement-direction',
    `Which Pokemon moved ${movement.replaceAll('-', ' ')}?`,
    speciesIds,
    (id) => spawns.some((spawn) => spawn.speciesId === id && spawn.movement === movement),
  )
}

function sideQuestion(spawns: FieldObservationSpawn[], speciesIds: number[], axis: 'x' | 'y') {
  const entries = spawns.map((spawn) => ({
    speciesId: spawn.speciesId,
    position: getFieldObservationSpawnPosition(spawn, 0)[axis],
  }))
  if (entries.some(({ position }) => Math.abs(position - FIELD_OBSERVATION_ZONE_START) < ZONE_MARGIN)) return null
  return speciesPredicateQuestion(
    axis === 'x' ? 'left-side' : 'top-side',
    `Which Pokemon entered the frame in the ${axis === 'x' ? 'left' : 'top'} third?`,
    speciesIds,
    (id) => entries.some(({ speciesId, position }) =>
      speciesId === id && position < FIELD_OBSERVATION_ZONE_START),
  )
}

function regionQuestion(
  spawns: FieldObservationSpawn[],
  speciesIds: number[],
  random: RandomFn,
): QuestionCandidate | null {
  const speciesId = speciesIds[Math.floor(random() * speciesIds.length)]
  const speciesSpawns = spawns.filter((spawn) => spawn.speciesId === speciesId)
  if (speciesSpawns.length === 0) return null
  const counts = new Map<string, number>()
  for (const spawn of speciesSpawns) {
    const { x } = getFieldObservationSpawnPosition(spawn, 0)
    if (Math.abs(x - FIELD_OBSERVATION_ZONE_START) < ZONE_MARGIN ||
        Math.abs(x - FIELD_OBSERVATION_ZONE_END) < ZONE_MARGIN) return null
    const region = x < FIELD_OBSERVATION_ZONE_START ? 'left' : x > FIELD_OBSERVATION_ZONE_END ? 'right' : 'center'
    counts.set(region, (counts.get(region) || 0) + 1)
  }
  const max = Math.max(...counts.values())
  const winners = Array.from(counts.entries()).filter(([, count]) => count === max)
  if (winners.length !== 1) return null

  return {
    question: {
      id: 'field-species-region',
      type: 'species-region',
      prompt: `Which lane did ${getSpeciesName(speciesId)} start in most often?`,
      options: [
        { id: 'region:left', label: 'Left' },
        { id: 'region:center', label: 'Center' },
        { id: 'region:right', label: 'Right' },
      ],
    },
    correctOptionId: `region:${winners[0][0]}`,
    rewardSpeciesIds: [speciesId],
  }
}

function mostCommonTypeQuestion(spawns: FieldObservationSpawn[]): QuestionCandidate | null {
  const counts = new Map<string, number>()
  for (const spawn of spawns) {
    for (const type of getFieldObservationSpawnTypes(spawn)) {
      counts.set(type, (counts.get(type) || 0) + 1)
    }
  }
  if (counts.size < 2) return null
  const max = Math.max(...counts.values())
  const winners = Array.from(counts.entries()).filter(([, count]) => count === max)
  if (winners.length !== 1) return null

  const optionTypes = unique([winners[0][0], ...Array.from(counts.keys()), ...TYPE_NAMES]).slice(0, 4)
  return {
    question: {
      id: 'field-most-common-type',
      type: 'most-common-type',
      prompt: 'Which Pokemon type appeared most often?',
      options: optionTypes.map((type) => ({ id: `type:${type}`, label: type })),
    },
    correctOptionId: `type:${winners[0][0]}`,
    rewardSpeciesIds: [],
  }
}

function typeAppearedQuestion(spawns: FieldObservationSpawn[], random: RandomFn): QuestionCandidate | null {
  const appearedTypes = unique(spawns.flatMap((spawn) => getFieldObservationSpawnTypes(spawn)))
  if (appearedTypes.length === 0) return null
  const absentTypes = TYPE_NAMES.filter((type) => !appearedTypes.includes(type))
  const askAppeared = absentTypes.length === 0 || random() < 0.5
  const type = askAppeared
    ? appearedTypes[Math.floor(random() * appearedTypes.length)]
    : absentTypes[Math.floor(random() * absentTypes.length)]
  return yesNoQuestion('type-appeared', `Did any ${type}-type Pokemon appear?`, appearedTypes.includes(type))
}

function buildFallbackQuestion(spawns: FieldObservationSpawn[]): QuestionCandidate {
  return numberQuestion('total-count', 'How many Pokemon appeared in total?', spawns.length, spawns.length)
}

function buildRewardSubjects(
  spawns: FieldObservationSpawn[],
): FieldObservationRewardSubject[] {
  const subjectsByForm = new Map<string, FieldObservationRewardSubject>()

  for (const spawn of spawns) {
    if (subjectsByForm.has(spawn.formId)) continue
    const formData = getPokemonForm(spawn.formId) || getPokemonSpecies(spawn.speciesId)
    subjectsByForm.set(spawn.formId, {
      speciesId: spawn.speciesId,
      formId: spawn.formId,
      level: spawn.level,
      baseExperience: formData?.base_experience,
      pokemonResearchXp: 1,
    })
  }

  return Array.from(subjectsByForm.values())
}

function countBySpecies(spawns: FieldObservationSpawn[]) {
  const counts = new Map<number, number>()
  for (const spawn of spawns) {
    counts.set(spawn.speciesId, (counts.get(spawn.speciesId) || 0) + 1)
  }
  return counts
}

function getConfiguredWeight(speciesId: number, pool: NormalizedFieldObservationPoolEntry[]) {
  return pool.filter((entry) => entry.speciesId === speciesId).reduce((sum, entry) => sum + entry.weight, 0)
}

function getSpeciesName(speciesId: number) {
  return getPokemonSpecies(speciesId)?.name || `Pokemon #${speciesId}`
}

function hasGenderDifferences(speciesId: number) {
  return !!getPokemonSpecies(speciesId)?.has_gender_differences
}

function hasConsecutiveAppearance(spawns: FieldObservationSpawn[], speciesId: number) {
  const ordered = [...spawns].sort((a, b) => a.startMs - b.startMs)
  return ordered.some((spawn, index) => index > 0 && spawn.speciesId === speciesId && ordered[index - 1].speciesId === speciesId)
}

function maxAppearanceOverlap(spawns: FieldObservationSpawn[], a: number, b: number) {
  let max = 0
  for (const first of spawns.filter((spawn) => spawn.speciesId === a)) {
    for (const second of spawns.filter((spawn) => spawn.speciesId === b)) {
      max = Math.max(max, Math.min(first.startMs + first.durationMs, second.startMs + second.durationMs) -
        Math.max(first.startMs, second.startMs))
    }
  }
  return max
}

function getPairs(speciesIds: number[]): [number, number][] {
  const pairs: [number, number][] = []
  for (let i = 0; i < speciesIds.length; i++) {
    for (let j = i + 1; j < speciesIds.length; j++) {
      pairs.push([speciesIds[i], speciesIds[j]])
    }
  }
  return pairs
}

function pickWeighted(
  pool: NormalizedFieldObservationPoolEntry[],
  random: RandomFn,
): NormalizedFieldObservationPoolEntry {
  const total = pool.reduce((sum, entry) => sum + entry.weight, 0)
  let roll = random() * total
  for (const entry of pool) {
    roll -= entry.weight
    if (roll <= 0) return entry
  }
  return pool[pool.length - 1]
}

function getRarestPoolEntries(pool: NormalizedFieldObservationPoolEntry[]) {
  const minWeight = Math.min(...pool.map((entry) => entry.weight))
  return pool.filter((entry) => entry.weight === minWeight)
}

function rollLevel(min: number, max: number, random: RandomFn) {
  const lower = Math.min(min, max)
  const upper = Math.max(min, max)
  return Math.floor(random() * (upper - lower + 1)) + lower
}

function randomRange(min: number, max: number, random: RandomFn) {
  return min + (max - min) * random()
}

function lerp(start: number, end: number, amount: number) {
  return start + (end - start) * amount
}

function clampNumber(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min
  return Math.max(min, Math.min(max, value))
}

function clampInteger(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(value)))
}

function unique<T>(values: T[]): T[] {
  return Array.from(new Set(values))
}
