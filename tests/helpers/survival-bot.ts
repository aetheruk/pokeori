import { meadowSurvivalSettings as defaultSettings } from '@/data/games/survival'
import type { SurvivalSettings } from '@/data/games/survival/types'
import { isInsideSurvivalHazard } from '@/utilities/research/survival-bosses'
import {
  createSurvivalState,
  stepSurvival,
  SURVIVAL_MOVES,
  type SurvivalMove,
  type SurvivalRound,
  type SurvivalState,
  type SurvivalUpgrade,
  type SurvivalProof,
} from '@/utilities/research/survival'
const startTime = 10_000
const duration = 90
const priorities: SurvivalUpgrade[] = [
  'evolve-a',
  'evolve-b',
  'mastery-hybrid',
  'mastery-focus',
  'affinity',
  'power',
  'echo',
  'haste',
  'vitality',
  'magnet',
  'reach',
  'guard',
  'speed',
  'might',
  'fortitude',
  'recovery',
]
const vectors: Record<SurvivalMove, [number, number]> = {
  idle: [0, 0],
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
  'up-right': [Math.SQRT1_2, -Math.SQRT1_2],
  'up-left': [-Math.SQRT1_2, -Math.SQRT1_2],
  'down-right': [Math.SQRT1_2, Math.SQRT1_2],
  'down-left': [-Math.SQRT1_2, Math.SQRT1_2],
}
export function chooseMove(
  s: SurvivalState,
  settings = defaultSettings,
): SurvivalMove {
  let best: SurvivalMove = 'idle',
    bestValue = -Infinity
  for (const move of SURVIVAL_MOVES) {
    const [dx, dy] = vectors[move]
    const x = Math.max(
      30,
      Math.min(settings.cols * 100 - 30, s.player.x + dx * 100),
    )
    const y = Math.max(
      30,
      Math.min(settings.rows * 100 - 30, s.player.y + dy * 100),
    )
    const targets = s.drops
      .map((d) => ({ distance: Math.hypot(x - d.x, y - d.y), d }))
      .sort((a, b) => a.distance - b.distance)
    const danger = s.enemies.reduce(
      (sum, e) => sum + Math.max(0, 180 - Math.hypot(x - e.x, y - e.y)) * 2,
      0,
    )
    const shots = s.shots.reduce(
      (sum, e) =>
        sum +
        Math.max(0, 125 - Math.hypot(x - e.x - e.dx * 2, y - e.y - e.dy * 2)) *
          2,
      0,
    )
    const boss = s.enemies.find((e) => e.boss)
    const eventReward = s.arenaMarkers
      .filter(
        (m) =>
          m.kind !== 'hazard' &&
          !m.guardIds.some((id) => s.enemies.some((e) => e.id === id)) &&
          (m.kind !== 'berry' || s.hp < s.maxHp - 10),
      )
      .reduce(
        (best, m) =>
          Math.max(
            best,
            Math.max(0, 500 - Math.hypot(x - m.x, y - m.y)) *
              (m.kind === 'berry' ? 0.56 : 0.48),
          ),
        0,
      )
    const hazards = s.arenaMarkers
      .filter(
        (m) => m.kind === 'hazard' && !m.impacted && m.impactTick - s.tick < 10,
      )
      .reduce(
        (sum, m) =>
          sum +
          (m.shape
            ? isInsideSurvivalHazard(m, { x, y })
              ? 400
              : 0
            : Math.max(0, m.radius + 60 - Math.hypot(x - m.x, y - m.y)) * 3),
        0,
      )
    const reward = targets.length
      ? Math.min(200, Math.max(0, 350 - targets[0].distance)) +
        (targets[0].d.heal ? 40 : 0)
      : 0
    const bossScore = boss
      ? -Math.abs(Math.hypot(boss.x - x, boss.y - y) - 220) * 0.5
      : 0
    const nearest = s.enemies.length
      ? Math.min(...s.enemies.map((e) => Math.hypot(x - e.x, y - e.y)))
      : 300
    const fight = -Math.abs(nearest - 210) * 0.18
    const edge = Math.min(
      x,
      y,
      settings.cols * 100 - x,
      settings.rows * 100 - y,
    )
    const value =
      reward +
      eventReward -
      hazards +
      bossScore +
      fight -
      danger -
      shots +
      Math.min(edge, 150) * 0.18 +
      (move === s.move ? 4 : 0)
    if (value > bestValue) {
      bestValue = value
      best = move
    }
  }
  return best
}
export function runSurvivalBot(
  round: SurvivalRound,
  active: boolean,
  moveEvery = 1,
  idleUpgrade = false,
  settings: SurvivalSettings = defaultSettings,
  timeLimit = duration,
) {
  let s = createSurvivalState(settings, round)
  const proof: SurvivalProof = {
    kind: 'survival',
    version: 1,
    startTime,
    tick: 0,
    inputs: [],
  }
  while (s.status === 'playing' || s.status === 'upgrade') {
    const move =
      idleUpgrade && s.status === 'upgrade'
        ? 'idle'
        : active
          ? s.tick % moveEvery === 0
            ? chooseMove(s, settings)
            : s.move
          : 'idle'
    const upgrade =
      s.status === 'upgrade'
        ? (priorities.find((i) => s.choices.includes(i)) ?? s.choices[0])
        : undefined
    const input = {
      tick: s.tick + 1,
      ...(move !== s.move ? { move } : {}),
      ...(upgrade ? { upgrade } : {}),
    }
    if (input.move !== undefined || input.upgrade !== undefined)
      proof.inputs.push(input)
    s = stepSurvival(settings, timeLimit, round, s, input)!
    if (s.enemies.length > settings.maxEnemies)
      throw new Error('Enemy cap exceeded')
  }
  proof.tick = s.tick
  return { s, proof }
}
