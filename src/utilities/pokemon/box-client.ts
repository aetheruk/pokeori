import type { getPokemon, getPokemonBoxInitialState } from '@/app/(frontend)/game/pokemon/actions/box'
import { ApiResponseError } from '@/utilities/auth/session-policy'

export async function fetchPokemonBoxPage(
  page: number,
  limit: number,
  boxId: string | null,
  signal: AbortSignal,
): Promise<Awaited<ReturnType<typeof getPokemon>>> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (boxId !== null) params.set('boxId', boxId)
  return readPokemonBox(params, signal)
}

export async function fetchPokemonBoxInitialState(
  signal: AbortSignal,
): Promise<Awaited<ReturnType<typeof getPokemonBoxInitialState>>> {
  return readPokemonBox(new URLSearchParams({ initial: '1' }), signal)
}

async function readPokemonBox<T>(params: URLSearchParams, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/api/game/box?${params}`, {
    cache: 'no-store',
    credentials: 'same-origin',
    signal,
  })
  if (!response.ok) throw new ApiResponseError('Could not load Pokémon box', response.status)
  return response.json()
}
