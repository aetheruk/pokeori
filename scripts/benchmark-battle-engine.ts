/**
 * CPU-only benchmark for the battle runtime. Run with:
 *   bun scripts/benchmark-battle-engine.ts
 * Results are deliberately not timing assertions: runner speeds vary.
 */
import { createHash } from 'node:crypto'
import { allPokemon } from '@/data/pokemon'
import { getEnemyAiMoveIds, selectEnemyAiMoveLoadout } from '@/utilities/battle/enemy-ai'
import { calculateDamage } from '@/utilities/battle/damage-calc'
import { resolveMetronomeMove } from '@/utilities/battle/metronome'
import type { BattleAiProfileId } from '@/data/types'
import { makeBattlePokemon, makePveBattleState } from '../tests/helpers/battle-fixtures'
import { patchVisualHp, type VisualHpPatch } from '@/utilities/battle/engine/visual-state'

const profiles = ['wild', 'trainer', 'advanced', 'boss'] as const satisfies readonly BattleAiProfileId[]
const roster = allPokemon.flatMap(species =>
  species.forms.map(form => makeBattlePokemon({ formId: form.id, speciesId: species.id, types: form.types })),
)
const randomFrom = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 0x100000000
}
function run(name: string, work: () => unknown) {
  const before = performance.now()
  const cpuBefore = process.cpuUsage()
  const result = work()
  const ms = performance.now() - before
  const cpu = process.cpuUsage(cpuBefore)
  const digest = createHash('sha256').update(JSON.stringify(result)).digest('hex').slice(0, 16)
  console.log(JSON.stringify({ name, ms: Math.round(ms * 100) / 100, cpuMs: (cpu.user + cpu.system) / 1000, digest }))
}

function eligibility() {
  return roster.map((mon, index) =>
    profiles.map((profile, i) =>
      getEnemyAiMoveIds({ ...mon, level: [10, 35, 60, 100][i] }, {
        profile, isWildBattle: profile === 'wild', doubleBattle: index % 2 === 0,
      }),
    ),
  )
}
function loadouts() {
  return roster.map((mon, index) =>
    selectEnemyAiMoveLoadout({
      enemyMon: { ...mon, level: [10, 35, 60, 100][index % 4], ...(index % 7 === 0 ? { aiMoves: ['fire-blast', 'hidden-power'] } : {}) },
      profile: profiles[index % 4], isWildBattle: index % 4 === 0,
      doubleBattle: index % 2 === 0, random: randomFrom(index + 1),
    }),
  )
}
function damage() {
  const original = Math.random
  Math.random = randomFrom(12)
  try {
    const attacker = makeBattlePokemon({ ability: 'blaze', types: ['fire'], currentHp: 20 })
    const defender = makeBattlePokemon({ ability: 'thick_fat', types: ['grass', 'steel'] })
    let sum = 0
    let crits = 0
    for (let i = 0; i < 100_000; i++) {
      const result = calculateDamage(attacker, defender, ['power', 'speed', 'tech'][i % 3] as 'power' | 'speed' | 'tech', 1.35, 'fire')
      sum += result.damage
      crits += Number(result.isCrit)
    }
    return { sum, crits }
  } finally {
    Math.random = original
  }
}

function randomMoves() {
  const random = randomFrom(42)
  return Array.from({ length: 10_000 }, () => resolveMetronomeMove(random).id)
}

const iterations = Math.max(1, Number(process.env.BENCH_ITERATIONS) || 3)
console.log(JSON.stringify({ forms: roster.length, eligibilityCases: roster.length * profiles.length }))
if (!process.env.BENCH_VISUAL_ONLY) {
run('eligibility-cold', eligibility)
for (let i = 0; i < iterations; i++) {
  run('eligibility-warm', eligibility)
  run('loadouts', loadouts)
  run('damage', damage)
  run('random-moves', randomMoves)
}
}


// A long 6v6 battle has up to 120 log entries. Compare UI-only HP updates
// against the previous full structuredClone, excluding animation timers.
function visualPatches(legacy: boolean) {
  let state = makePveBattleState({
    playerTeam: Array.from({ length: 6 }, (_, i) => makeBattlePokemon({ id: `p${i}` })),
    enemyTeam: Array.from({ length: 6 }, (_, i) => makeBattlePokemon({ id: `e${i}` })),
    history: Array.from({ length: 120 }, (_, i) => ({
      turn: 120 - i, playerStance: 'power', enemyStance: 'tech', result: 'win',
      damageDealt: 20, damageTaken: 10, message: 'Player attacked! Enemy countered. Weather and ability effects resolved.',
    })),
  })
  const updates: VisualHpPatch[] = [
    { side: 'player', index: 0, hp: mon => mon.currentHp === 120 ? 100 : 120 },
    { side: 'enemy', index: 0, hp: mon => mon.currentHp === 120 ? 90 : 120 },
  ]
  for (let i = 0; i < 5_001; i++) {
    if (legacy) {
      state = structuredClone(state)
      for (const {side,index,hp} of updates) {
        const team = side === 'player' ? state.playerTeam : state.enemyTeam
        team[index].currentHp = hp(team[index])
      }
    } else state = patchVisualHp(state, updates)
  }
  return state
}
run('visual-hp-deep-copy', () => visualPatches(true))
run('visual-hp-patch', () => visualPatches(false))
