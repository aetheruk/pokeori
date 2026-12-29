'use client'

import { useState } from 'react'
import { SWRConfig } from 'swr'
import { GridPuzzleGame } from '@/app/(frontend)/game/research/encounter/grid-puzzle'
import { WebRoutingGame } from '@/app/(frontend)/game/research/encounter/web-routing'
import { azaleaWebRouting } from '@/data/games/rock-push/entries/azalea-gym'
import { AZALEA_GYM_TRIAL_ID } from '@/data/johto-azalea-gym'
import { verifyRockPushProof } from '@/utilities/research/rock-push-verification'
import { RockPushGame } from '@/app/(frontend)/game/research/encounter/rock-push'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import {
  gridPuzzleGames,
  type GridPuzzleVariant,
} from '@/data/games/grid-puzzle'
import { SLOWPOKE_WELL_PASSAGE_GAME_ID, SLOWPOKE_WELL_DEEP_PASSAGE_GAME_ID } from '@/data/slowpoke-well'
import { POKEMON_RARITY_IDS } from '@/utilities/pokemon/rarity-effects'
import { GRID_TILE_PALETTE_IDS, type GridTilePaletteId } from '@/data/games/grid-tiles'
import type { RequirementData } from '@/utilities/requirements'
import {
  TRAINER_GENDERS,
  type TrainerGender,
} from '@/utilities/trainer-appearance'

export function GridAppearanceFixture() {
  const [gender, setGender] = useState<TrainerGender>('neither')
  const [variant, setVariant] = useState<GridPuzzleVariant | 'adventure' | 'side-exits' | 'rarity' | 'slowpoke-well' | 'slowpoke-well-2' | 'azalea-web'>('rock-push')
  const [palette, setPalette] = useState<GridTilePaletteId | ''>('')
  const source = gridPuzzleGames.find(
    (entry) => variant === 'azalea-web' ? entry.id === AZALEA_GYM_TRIAL_ID : variant === 'slowpoke-well' ? entry.id === SLOWPOKE_WELL_PASSAGE_GAME_ID : variant === 'slowpoke-well-2' ? entry.id === SLOWPOKE_WELL_DEEP_PASSAGE_GAME_ID : entry.settings.variant === (variant === 'adventure' || variant === 'side-exits' || variant === 'rarity' ? 'rock-push' : variant),
  )!
  const encounter = {
    ...source,
    id: 'appearance-fixture',
    settings: {
      ...source.settings,
      timeLimit: 300,
      ...(palette && { tilePaletteId: palette }),
      ...(palette && source.settings.variant === 'rock-push' && {
        screens: source.settings.screens?.map((screen) => ({ ...screen, tilePaletteId: palette })),
      }),
      ...(variant === 'side-exits' && {
        variant: 'rock-push' as const,
        tilePaletteId: palette || 'wooden-interior',
        playerStart: { x: 1, y: 3 },
        startScreen: 'left-room',
        grid_size: 7,
        boulders: [],
        holes: [],
        barriers: [],
        screens: [
          { id: 'left-room', sideWallEdges: ['left' as const], teleporters: [{
            id: 'side-door', x: 0, y: 3, wallSide: 'left' as const,
            target: { screen: 'right-room', x: 5, y: 3 },
          }] },
          { id: 'right-room', sideWallEdges: ['right' as const], tilePaletteId: palette || 'basic-cave', winTiles: [{ x: 6, y: 3, wallSide: 'right' as const }] },
        ],
      }),
      ...(variant === 'rarity' && {
        variant:'rock-push' as const, tilePaletteId:'grass' as const,
        playerStart:{x:3,y:5},startScreen:'rarity',grid_size:7,boulders:[],holes:[],barriers:[],
        screens:[{id:'rarity',grid_size:7,winTiles:[{x:3,y:0}],objects:POKEMON_RARITY_IDS.map((rarity,i)=>({
          id:`rarity-${rarity}`,objectId:'pokemon-battle-trigger',x:i%7,y:1+Math.floor(i/7),
          overworldSpriteId:'25',pokemonAppearance:{formId:'25',rarity,isAlpha:rarity==='gold'},
        }))}],
      }),
      ...(variant === 'adventure' && {
        // Keep the integration fixture independent of retired Test encounters.
        variant: 'rock-push' as const,
        tilePaletteId: palette || 'grass',
        playerStart: { x: 1, y: 1 },
        startScreen: 'entry',
        grid_size: 7,
        boulders: [],
        holes: [],
        barriers: [],
        screens: [{
          id: 'entry',
          grid_size: 7,
          winTiles: [{ x: 3, y: 0 }],
          objects: [{
            id: 'entry-rattata',
            objectId: 'route-1-rattata-trigger',
            x: 3,
            y: 1,
            interaction: { type: 'battle' as const, targetId: 'pallet-orientation-lab-rattata', victory: 'clear' as const },
          }],
        }],
      }),
    },
  }
  return (
    <section aria-label="Grid appearance fixture">
      <label>
        Character{' '}
        <select
          aria-label="Grid character"
          value={gender}
          onChange={(event) => setGender(event.target.value as TrainerGender)}
        >
          {TRAINER_GENDERS.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      <label>
        Game{' '}
        <select
          aria-label="Grid variant"
          value={variant}
          onChange={(event) =>
            setVariant(event.target.value as GridPuzzleVariant | 'adventure' | 'side-exits' | 'rarity' | 'slowpoke-well' | 'slowpoke-well-2' | 'azalea-web')
          }
        >
          <option>rock-push</option>
          <option>adventure</option>
          <option>rarity</option>
          <option>side-exits</option>
          <option>slowpoke-well</option>
          <option>slowpoke-well-2</option>
          <option>azalea-web</option>
          <option>voltorb</option>
          <option>echo-map</option>
        </select>
      </label>
      <label>
        Palette{' '}
        <select aria-label="Grid palette" value={palette} onChange={(event) => setPalette(event.target.value as GridTilePaletteId | '')}>
          <option value="">Authored</option>
          {GRID_TILE_PALETTE_IDS.map((id) => <option key={id} value={id}>{id}</option>)}
        </select>
      </label>
      <SWRConfig value={{ isPaused: () => true }}>
        <UserProvider
          key={`${gender}-${variant}-${palette}`}
          initialGameData={
            {
              user: {
                id: 'ui-test',
                trainerName: 'Sprite test',
                trainerGender: gender,
              },
              inventory: [],
              pokemon: [],
            } as unknown as RequirementData
          }
        >
          <AudioProvider>
            <div className="h-[780px]">
              {variant === 'azalea-web'
                ? <WebRoutingGame encounter={encounter as import('@/data/games/grid-puzzle').GridPuzzleRockPushGameConfig}
                    routing={azaleaWebRouting}
                    actions={{
                      start: async () => ({ success: true }),
                      complete: async (_id, success, _score, _losses, _endless, _prizes, _drawing, proof) => ({
                        success: true, activitySuccess: !!success && verifyRockPushProof(
                          encounter.settings as import('@/data/games/grid-puzzle').GridPuzzleRockPushSettings, proof,
                        ).solved,
                      }),
                    }} />
                : variant === 'rarity'
                ? <RockPushGame encounter={encounter as import('@/data/games/grid-puzzle').GridPuzzleRockPushGameConfig}
                    actions={rarityActions} />
                : <GridPuzzleGame encounter={encounter} />}
            </div>
          </AudioProvider>
        </UserProvider>
      </SWRConfig>
    </section>
  )
}

const rarityActions = {
  start: async () => ({success:true}),
}
