import { describe, expect, test } from 'bun:test'
import {
  advanceGather, applyGatherEvent, createGatherRound, createGatherState, gatherObjectY,
  GATHER_BASKET_TOP, GATHER_EVENT_LIMIT, GATHER_PLAY_MS, GATHER_READY_MS, verifyGatherProof, verifyGatherSettlement,
  type GatherEvent, type GatherRound,
} from '@/utilities/research/field-gather'
import { getFieldResearchVariants, rollFieldResearchVariant } from '@/utilities/research/field-research-snap'
import type { FieldObservationPublicCollectibleDrop } from '@/utilities/research/field-observation'

const item = (id: string): FieldObservationPublicCollectibleDrop => ({
  id, itemId: 'escape-rope', label: 'Escape Rope', kind: 'item',
  x: 14, y: 20, startMs: 1000, durationMs: 1700,
})
const round: GatherRound = {
  gameType: 'field-gather',
  objects: [
    { id: 'a', kind: 'item', drop: item('a'), x: 500, arrivalMs: 3000 },
    { id: 'b', kind: 'pokemon', formId: '179', x: 500, arrivalMs: 5000 },
    { id: 'c', kind: 'item', drop: item('c'), x: 850, arrivalMs: 6500 },
  ],
}
const down: GatherEvent = { type: 'down', t: 1000, x: 500 }

describe('Field Gather bonus research', () => {
  test('gives Gather and the other eligible modes one equal slot, excluding Cry when muted', () => {
    for (const audio of [true, false]) {
      const modes = getFieldResearchVariants(audio)
      expect(modes).toHaveLength(audio ? 7 : 6)
      const observed = modes.map((_, slot) => rollFieldResearchVariant(audio, (max) => {
        expect(max).toBe(modes.length)
        return slot
      }))
      expect(observed).toEqual([...modes])
      expect(observed.filter((mode) => mode === 'gather')).toHaveLength(1)
      if (!audio) expect(observed).not.toContain('cry')
    }
  })

  test('reschedules each rolled bubble exactly once and uses only eligible habitat hazards', () => {
    const drops = Array.from({ length: 12 }, (_, index) => item(String(index)))
    drops[4] = { ...drops[4], kind: 'egg', itemId: 'egg', rarity: 'shiny' }
    const r = createGatherRound(drops, [{ speciesId: 179, weight: 1 }, { speciesId: 41, formId: '41', weight: 0 }], () => 0)
    expect(r.objects.filter((value) => value.kind === 'item').map((value) => value.drop)).toEqual(drops)
    expect(r.objects[0].kind).toBe('item')
    r.objects.forEach((object, index) => {
      expect(gatherObjectY(object, object.arrivalMs)).toBe(GATHER_BASKET_TOP)
      expect(object.arrivalMs).toBeLessThan(GATHER_PLAY_MS)
      if (index) expect(object.arrivalMs).toBeGreaterThan(r.objects[index - 1].arrivalMs)
      if (object.kind === 'pokemon') {
        expect(object.formId).toBe('179')
        expect(object.x).not.toBe(r.objects[index - 1]?.x)
        expect(object.x).not.toBe(r.objects[index + 1]?.x)
      }
    })
    expect(createGatherRound([item('one')], [{ speciesId: 179, weight: 1 }], () => 0).objects).toHaveLength(2)
  })

  test('nothing drops until held, release settles whatever has been collected', () => {
    expect(verifyGatherProof(round, [], 5000)).toBeNull()
    expect(verifyGatherProof(round, [], GATHER_READY_MS)).toMatchObject({ ended: 'not-started', collected: [] })
    expect(verifyGatherProof(round, [down, { type: 'up', t: 3500 }], 4000)).toMatchObject({ ended: 'released', collected: [] })
    expect(verifyGatherProof(round, [down, { type: 'up', t: 4200 }], 4400)).toMatchObject({ ended: 'released', collected: ['a'] })
  })

  test('a Pokémon collision immediately ends the run without removing earned items', () => {
    const result = verifyGatherProof(round, [down], 9000)!
    expect(result.ended).toBe('collision')
    expect(result.collected).toEqual(['a'])
    expect(result.time).toBeLessThan(6000)
    const late = { type: 'move' as const, x: 850, t: 7100 }
    expect(verifyGatherProof(round, [down, late], 9000)).toMatchObject({ ended: 'collision', collected: ['a'] })
    expect(verifyGatherProof(round, [down, late, { type: 'up', t: 7500 }], 9000)).toBeNull()
  })

  test('avoiding a hazard then catching another item is replayable at varying frame rates', () => {
    const events: GatherEvent[] = [down, { type: 'move', x: 850, t: 4700 }, { type: 'up', t: 7800 }]
    for (const frame of [13, 32, 150]) {
      const state = createGatherState()
      for (const event of events) {
        for (let t = state.time + frame; t < event.t; t += frame) advanceGather(round, state, t)
        expect(applyGatherEvent(round, state, event)).toBe(true)
      }
      expect(state).toEqual(verifyGatherProof(round, events, 8000)!)
      expect(state.collected).toEqual(['a', 'c'])
      expect(state.ended).toBe('released')
    }
  })

  test('a fast swipe across a falling Pokémon still contacts it', () => {
    const events: GatherEvent[] = [
      down, { type: 'move', t: 2000, x: 140 }, { type: 'move', t: 6000, x: 850 },
    ]
    expect(verifyGatherProof(round, events, 6100)).toMatchObject({ ended: 'collision', collected: [] })
  })

  test('only a bounded, monotonic single-hold transcript can settle', () => {
    for (const events of [
      [{ type: 'down', t: 0, x: 0 }], [{ type: 'move', t: 0, x: 500 }],
      [down, down], [down, { type: 'up', t: 999 }],
      [down, { type: 'move', t: 1900, x: Infinity }], [down, { type: 'up', t: 9000 }],
      [down, { type: 'up', t: 2000 }, { type: 'down', t: 3000, x: 500 }],
      Array.from({ length: GATHER_EVENT_LIMIT + 1 }, () => down),
    ]) expect(verifyGatherProof(round, events, 8000)).toBeNull()
    expect(verifyGatherProof(round, [down], 2000)).toBeNull()
    expect(verifyGatherProof(round, [down], NaN)).toBeNull()
    const safe: GatherRound = { gameType: 'field-gather', objects: [round.objects[0]] }
    expect(verifyGatherProof(safe, [down], 1000 + GATHER_PLAY_MS)).toMatchObject({ ended: 'time', collected: ['a'] })
  })

  test('settlement verifies session, server reward IDs and immutable retry including zero items', () => {
    const proof = { startedAt: 100_000, events: [down, { type: 'up', t: 4200 }] }
    const args = { round, proof, startTime: 100_000, now: 104_500, rewardIds: ['a', 'c'] }
    expect(verifyGatherSettlement(args)).toEqual({ collected: ['a'], won: true })
    expect(verifyGatherSettlement({ ...args, previous: ['a'] })).toEqual({ collected: ['a'], won: true })
    expect(verifyGatherSettlement({ ...args, previous: [] })).toBeNull()
    expect(verifyGatherSettlement({ ...args, rewardIds: ['c'] })).toBeNull()
    expect(verifyGatherSettlement({ ...args, startTime: 101_000 })).toBeNull()
    expect(verifyGatherSettlement({ ...args, submittedClaims: [{ id: 'c', elapsedMs: 4000 }] })).toBeNull()
    expect(verifyGatherSettlement({ ...args, proof: { ...proof, events: [down, { type: 'up', t: 2000 }] } })).toEqual({ collected: [], won: false })
  })
})
