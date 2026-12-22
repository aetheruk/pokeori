import type { ArcadeGameType, ArcadeRound } from '@/utilities/research/arcade-authority'

interface Snapshot {
  encounterId: string
  startTime: number
  expiry: number
  roundData?: ArcadeRound
}

// Only a newly started, unplayed session may skip restore. The server already
// checked ownership, paid the entry cost and interrupted the catch streak.
export function initialArcadeRound(
  snapshot: Snapshot | undefined, encounterId: string, gameType: ArcadeGameType, now: number,
): ArcadeRound | null {
  const round = snapshot?.roundData
  if (!snapshot || !round || snapshot.encounterId !== encounterId ||
      !(snapshot.expiry > now) || !Number.isFinite(snapshot.startTime) ||
      now < snapshot.startTime || now - snapshot.startTime > 30_000 ||
      round.kind !== 'arcade' || round.gameType !== gameType || round.version !== 1 ||
      round.startedAt !== snapshot.startTime || round.revision !== 0 || !round.sessionId ||
      !round.settings || round.simulation?.tick !== 0 || round.simulation.status !== 'playing') {
    return null
  }
  // Local prediction updates the simulation pointer. Never mutate the RSC snapshot.
  return { ...round, simulation: structuredClone(round.simulation) }
}
