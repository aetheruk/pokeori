import type { SurvivalFeedback } from './survival'

export type SurvivalVisualFeedback = SurvivalFeedback & {
  key: string
  tick: number
}

/** Only the presentation history is trimmed. The verified step, pickups,
 * enemy population, collision areas, effects and score are never changed. */
export function retainSurvivalFeedback(
  previous: SurvivalVisualFeedback[],
  incoming: SurvivalFeedback[],
  tick: number,
  dense: boolean,
): SurvivalVisualFeedback[] {
  const events: SurvivalFeedback[] = []
  const pickups = new Map<'energy' | 'heal', SurvivalFeedback>()
  for (const f of incoming) {
    if (dense && (f.kind === 'energy' || f.kind === 'heal')) {
      const collected = pickups.get(f.kind)
      if (collected) collected.amount += f.amount
      else {
        const copy = { ...f }
        pickups.set(f.kind, copy)
        events.push(copy)
      }
    } else events.push(f)
  }
  const history = [
    ...previous.filter((f) => f.tick > tick - 8 && f.tick < tick),
    ...events.map((f, i) => ({ ...f, key: `${tick}:${i}`, tick })),
  ]
  if (!dense) return history.slice(-64)
  // Keep boss telegraphs, damage to the player, level evolutions and synergy
  // celebrations even in bursts of ordinary attacks/pickup particles.
  const important = (f: SurvivalVisualFeedback) =>
    f.boss ||
    f.kind === 'hurt' ||
    f.kind === 'boss-warning' ||
    f.kind === 'synergy' ||
    f.kind === 'evolve'
  const priority = history.filter(important).slice(-32)
  const ordinary = history
    .filter((f) => !important(f))
    .slice(-Math.max(0, 32 - priority.length))
  const kept = new Set([...priority, ...(priority.length < 32 ? ordinary : [])])
  return history.filter((f) => kept.has(f))
}
