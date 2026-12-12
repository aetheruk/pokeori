type StartReplay = (id: string) => Promise<{ success?: boolean } | null | undefined>
type StartLocationReplay = (
  id: string,
  consumedPokemonIds?: string[],
  options?: { replayEncounterItemId?: string },
) => ReturnType<StartReplay>

export async function startEncounterReplay(
  encounter: { locationId: string; rockSmashGameId?: string; encounterItemId?: string },
  startLocation: StartLocationReplay,
  startRockGame: StartReplay,
): Promise<'rock-smash' | 'location' | 'unavailable'> {
  if (encounter.rockSmashGameId) {
    const result = await startRockGame(encounter.rockSmashGameId)
    return result?.success ? 'rock-smash' : 'unavailable'
  }
  const result = encounter.encounterItemId
    ? await startLocation(encounter.locationId, undefined, {
        replayEncounterItemId: encounter.encounterItemId,
      })
    : await startLocation(encounter.locationId)
  return result?.success ? 'location' : 'unavailable'
}
