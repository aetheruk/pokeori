type StartReplay = (id: string) => Promise<{ success?: boolean } | null | undefined>

export async function startEncounterReplay(
  encounter: { locationId: string; rockSmashGameId?: string },
  startLocation: StartReplay,
  startRockGame: StartReplay,
): Promise<'rock-smash' | 'location' | 'unavailable'> {
  if (encounter.rockSmashGameId) {
    const result = await startRockGame(encounter.rockSmashGameId)
    return result?.success ? 'rock-smash' : 'unavailable'
  }
  const result = await startLocation(encounter.locationId)
  return result?.success ? 'location' : 'unavailable'
}
