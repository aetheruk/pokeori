import { describe, expect, test } from 'bun:test'
import {
  buildFieldObservationBerryRewards,
  FIELD_OBSERVATION_EV_BERRIES,
  getFieldObservationDyeNuts,
  getFieldObservationEvBerries,
  getFieldObservationHealingBerries,
  getFieldObservationNuts,
} from '@/utilities/research/berry-drops'

const subjects = [{ speciesId: 25, formId: '25', level: 10, pokemonResearchXp: 1 }]
const ids = (level: number, rng = () => 0.99) =>
  buildFieldObservationBerryRewards(subjects, level, rng).map(({ targetId }) => String(targetId))

describe('field observation forage', () => {
  test('guarantees two Apricorns, then three from level 36, including at level 1', () => {
    expect(ids(1)).toEqual(['nut-red', 'nut-red'])
    expect(ids(35).filter((id) => id?.startsWith('nut-'))).toHaveLength(2)
    expect(ids(36).filter((id) => id?.startsWith('nut-'))).toHaveLength(3)
    expect(buildFieldObservationBerryRewards([], 42, () => 0)).toEqual([])
  })

  test('keeps colour unlocks and moves Razz out of the bubble Apricorn table only', () => {
    expect(getFieldObservationNuts(14)).toContain('razz-berry')
    expect(getFieldObservationDyeNuts(14)).toEqual(['nut-red', 'nut-purple'])
    expect(getFieldObservationDyeNuts(15)).toContain('nut-green')
    expect(getFieldObservationDyeNuts(21)).toContain('nut-blue')
    expect(getFieldObservationDyeNuts(28)).toContain('nut-yellow')
    expect(getFieldObservationDyeNuts(39)).not.toContain('nut-black')
    expect(getFieldObservationDyeNuts(40)).toEqual(expect.arrayContaining(['nut-white', 'nut-black']))
    expect(ids(14)).not.toContain('razz-berry')
  })

  test('guarantees one berry at 16 and two draws from the combined table at 42', () => {
    const berries = (level: number, rng = () => 0.99) =>
      ids(level, rng).filter((id) => id?.endsWith('-berry'))
    expect(berries(15)).toEqual([])
    expect(berries(16, () => 0)).toEqual(['oran-berry'])
    expect(berries(41)).toHaveLength(1)
    expect(berries(42, () => 0)).toEqual(['oran-berry', 'cheri-berry'])
    expect(berries(42)).toEqual(['tamato-berry', 'grepa-berry'])
    expect(getFieldObservationEvBerries(41)).toEqual([])
    expect(getFieldObservationEvBerries(42)).toEqual([...FIELD_OBSERVATION_EV_BERRIES])
    expect(getFieldObservationHealingBerries(37)).not.toContain('lum-berry')
    expect(getFieldObservationHealingBerries(38)).toEqual(expect.arrayContaining(['sitrus-berry', 'lum-berry']))
    expect(getFieldObservationHealingBerries(69)).not.toContain('wiki-berry')
    expect(getFieldObservationHealingBerries(70)).toContain('wiki-berry')
  })

  test('every eligible healing and EV berry has the same first-draw chance', () => {
    for (const level of [42, 70]) {
      const pool = [...getFieldObservationHealingBerries(level), ...getFieldObservationEvBerries(level)]
      for (const [index, itemId] of pool.entries()) {
        const draws = ids(level, () => (index + 0.5) / pool.length).slice(3)
        expect(draws[0]).toBe(itemId)
        expect(draws[1]).not.toBe(itemId)
      }
    }
  })
})
