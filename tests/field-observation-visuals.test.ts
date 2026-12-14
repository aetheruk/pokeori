import { describe, expect, test } from 'bun:test'
import type { FieldObservationSettings } from '@/data/games/field-observation/types'
import { generateFieldObservationRound, isFieldObservationAnswerCorrect } from '@/utilities/research/field-observation'
import {
  getFieldObservationQuestionGuide, getFieldObservationSpawnClue, getFieldObservationSpawnPosition,
  getFieldObservationSpawnTypes,
} from '@/utilities/research/field-observation-visuals'

const settings: FieldObservationSettings = {
  pokemonPool: [
    { speciesId: 19, formId: '19', weight: 24 },
    { speciesId: 19, formId: '10091', weight: 6 },
    { speciesId: 3, weight: 20 },
    { speciesId: 25, weight: 12 },
    { speciesId: 41, weight: 18 },
    { speciesId: 74, weight: 10 },
    { speciesId: 95, weight: 10 },
  ],
  levelRange: { min: 20, max: 25 },
  timeLimit: 20,
  answerTimeLimit: 15,
  difficulty: 7,
}

function randomSeed(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0
    return seed / 2 ** 32
  }
}

describe('Field Observation visual scoring', () => {
  test('uses the actual displayed form type, not the base species type', () => {
    const spawn = generateFieldObservationRound(settings, randomSeed(1)).publicRoundData.spawns[0]
    const alolan = { ...spawn, speciesId: 19, formId: '10091' }
    expect(getFieldObservationSpawnTypes(alolan)).toEqual(['Dark', 'Normal'])
    expect(getFieldObservationSpawnClue(alolan, 'most-common-type')).toBeUndefined()
    expect(getFieldObservationSpawnClue(alolan, 'type-appeared')).toBeUndefined()
    expect(getFieldObservationSpawnClue(alolan, 'alternate-form')).toBe('Alternate form')
    expect(getFieldObservationSpawnClue({ ...alolan, shiny: true }, 'shiny-count')).toBe('✦ Shiny')
    expect(getFieldObservationSpawnClue({ ...alolan, shiny: true }, 'count-species')).toBeUndefined()
  })

  test('scores the published visual evidence across generated question families', () => {
    const seen = new Set<string>()
    const retired = new Set([
      'rarest-configured', 'rarest-appeared', 'closest-camera', 'hidden-overlay',
      'heaviest-appeared', 'fastest-appeared', 'lowest-capture-rate', 'same-evolution-line',
      'every-wave', 'final-wave-only', 'never-alone',
    ])
    for (let seed = 1; seed <= 3_000; seed++) {
      const { publicRoundData: { spawns, question }, privateRoundData } =
        generateFieldObservationRound(settings, randomSeed(seed), { questionMode: 'observation' })
      const { type, options } = question
      seen.add(type)
      expect(question.visualClues).toBe(true)
      expect(retired.has(type)).toBe(false)
      const accepted = options.filter(({ id }) => isFieldObservationAnswerCorrect(privateRoundData, id))
      expect(accepted).toHaveLength(1)

      if (type === 'left-side' || type === 'top-side') {
        const axis = type === 'left-side' ? 'x' : 'y'
        expect(getFieldObservationQuestionGuide(type)).toBe(axis === 'x' ? 'horizontal' : 'vertical')
        const displayed = spawns.filter((spawn) => getFieldObservationSpawnPosition(spawn, 0)[axis] < 100 / 3)
        expect([...new Set(displayed.map(({ speciesId }) => speciesId).filter((id) => options.some((o) => o.speciesId === id)))]).toEqual([accepted[0].speciesId!])
      } else if (type === 'appeared-together') {
        const pairOverlap = (ids: [number, number]) => Math.max(0,
          ...spawns.filter((s) => s.speciesId === ids[0]).flatMap((a) =>
            spawns.filter((s) => s.speciesId === ids[1]).map((b) =>
              Math.min(a.startMs + a.durationMs, b.startMs + b.durationMs) - Math.max(a.startMs, b.startMs))),
        )
        expect(pairOverlap(accepted[0].pairSpeciesIds!)).toBeGreaterThanOrEqual(400)
        expect(options.filter((o) => o.id !== accepted[0].id).every((o) => pairOverlap(o.pairSpeciesIds!) === 0)).toBe(true)
      } else if (type === 'first-appeared' || type === 'last-appeared') {
        const shown = type === 'first-appeared' ? spawns[0] : spawns.at(-1)!
        expect(accepted[0].speciesId).toBe(shown.speciesId)
        expect(spawns.filter((s) => s.speciesId !== shown.speciesId).every((s) =>
          Math.abs(s.startMs - shown.startMs) >= 300)).toBe(true)
      } else if (type === 'most-common-type') {
        const counts = new Map<string, number>()
        for (const spawn of spawns) {
          for (const pokemonType of getFieldObservationSpawnTypes(spawn)) {
            counts.set(pokemonType, (counts.get(pokemonType) ?? 0) + 1)
          }
        }
        expect(counts.get(accepted[0].label)).toBe(Math.max(...counts.values()))
      }
    }
    for (const type of ['left-side', 'top-side', 'appeared-together', 'first-appeared', 'last-appeared', 'most-common-type']) {
      expect(seen.has(type)).toBe(true)
    }
  })
})
