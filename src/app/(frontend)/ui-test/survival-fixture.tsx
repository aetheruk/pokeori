'use client'
import { useMemo, useState } from 'react'
import { SWRConfig } from 'swr'
import { SurvivalGame } from '@/app/(frontend)/game/research/encounter/survival'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import { survivalGames, meadowSurvivalSettings, meadowEndlessSurvivalSettings } from '@/data/games/survival'
import type { SurvivalGameConfig } from '@/data/games/survival/types'
import {
  createSurvivalRound,
  getVerifiedSurvivalResult,
} from '@/utilities/research/survival'
import type { RequirementData } from '@/utilities/requirements'

export function SurvivalFixture({
  quick = false,
  evolution = false,
  endless = false,
  rarity = false,
  v3 = false,
}: {
  quick?: boolean
  evolution?: boolean
  endless?: boolean
  rarity?: boolean
  v3?: false | 'full' | 'quick' | 'geometry' | 'endless' | 'build' | 'stress' | 'stress-pickups'
}) {
  const encounter = useMemo<SurvivalGameConfig>(
    () => {
      if (v3 === 'stress' || v3 === 'stress-pickups') return {
        ...survivalGames[0],
        id: `survival-v3-${v3}-fixture`,
        settings: {
          timeLimit: 24,
          survival: {
            ...meadowSurvivalSettings,
            v3: { startingRerolls: 0 },
            startingEnergy: 0, maxLevel: 1, maxEnemies: 60,
            requireBossDefeat: false, evolutionLevels: undefined, arenaEvents: [],
            enemyGroups: [
              ...(v3 === 'stress-pickups' ? ['19','41','74','92','100','113'].map((formId,i) => ({
                formId, start:0, count:10, gapTicks:1,
                hp:1, speed:20, damage:1, energy:3, heal:i===0?3:0,
                behavior:'chase' as const,
              })) : []),
              ...['19','41','74','92','100','113'].map((formId, i) => ({
                formId, start: v3 === 'stress-pickups' ? 5 : 0, count: 10, gapTicks: 1,
                ...(v3 === 'stress-pickups' && i === 0 ? {rarity:'shadow' as const}:{}),
                hp: 500, speed: 11 + i, damage: 1, energy: 1,
                behavior: (['chase','ranged','roll','phase','explode','support'] as const)[i],
              })),
              {formId:'130', boss:true, bossId:'gyarados', start:7, count:1, gapTicks:1,
                hp: 2000, speed:12, damage:1, energy:0, behavior:'charge'},
            ],
          },
        },
      }
      if (v3 === 'full') return survivalGames[0]
      if (v3 === 'endless') return survivalGames[1]
      if (v3 === 'quick' || v3 === 'geometry' || v3 === 'build') {
        const geometry = v3 === 'geometry'
        const build = v3 === 'build'
        return {
          ...survivalGames[0],
          id: `survival-v3-${v3}-fixture`,
          settings: {
            timeLimit: 12,
            survival: {
              ...meadowSurvivalSettings,
              v3: { startingRerolls: build ? 5 : 2 },
              startingEnergy: geometry ? 0 : build ? 40 : 4,
              maxLevel: geometry ? 1 : build ? 6 : 12,
              ...(build ? {energyPerLevel:1,energyLevelGrowth:0,energyLevelAcceleration:0} : {}),
              requireBossDefeat: false,
              evolutionLevels: undefined,
              arenaEvents: [],
              enemyGroups: geometry
                ? [
                    { formId:'130', boss:true, bossId:'gyarados', start:0, count:1,
                      gapTicks:1, hp:2000, speed:16, damage:1, energy:0, behavior:'charge' },
                    { formId:'113', start:0, count:1, gapTicks:1, hp:1000, speed:10,
                      damage:1, energy:0, behavior:'support' },
                    { formId:'92', start:0, count:1, gapTicks:1, hp:1000, speed:15,
                      damage:1, energy:0, behavior:'phase' },
                  ]
                : [{formId:'19', start:0, count:5, gapTicks:15, hp:8, speed:10,
                    damage:1, energy:2, behavior:'chase'}],
            },
          },
        }
      }
      return endless
        ? {...survivalGames[1], settings:{...survivalGames[1].settings,survival:meadowEndlessSurvivalSettings}}
        : quick || evolution || rarity
        ? {
            ...survivalGames[0],
            id: rarity ? 'survival-rarity-fixture' : evolution
              ? 'survival-evolution-fixture'
              : 'survival-quick-fixture',
            settings: {
              timeLimit: 12,
              survival: {
                ...meadowSurvivalSettings,
                startingEnergy: rarity ? 0 : evolution ? 10 : 4,
                ...(rarity ? {fallbackAppearance:{rarity:'gold' as const,isAlpha:true}} : {}),
                evolutionLevels: evolution
                  ? { branch: 2, mastery: 3 }
                  : undefined,
                arenaEvents: [],
                ...(evolution
                  ? { useCompanion: false, fallbackFormId: '1' }
                  : {}),
                requireBossDefeat: false,
                enemyGroups: [
                  {
                    formId: '19',
                    ...(rarity ? {rarity:'shadow' as const} : {}),
                    start: 0,
                    count: 5,
                    gapTicks: 15,
                    hp: 8,
                    speed: 10,
                    damage: 1,
                    energy: 2,
                    behavior: 'chase' as const,
                  },
                ],
              },
            },
          }
        : {...survivalGames[0], settings:{...survivalGames[0].settings,survival:meadowSurvivalSettings}}
    },
    [quick, evolution, endless, rarity, v3],
  )
  const [result, setResult] = useState('')
  const actions = useMemo(() => {
    let startTime = Date.now()
    const fixtureSessionKey = v3 === 'quick' ? 'ui-test-survival-v3-start' : null
    let seed = 42
    if (fixtureSessionKey && typeof window !== 'undefined') {
      try {
        const saved = JSON.parse(sessionStorage.getItem(fixtureSessionKey) || 'null') as { startTime: number; seed: number } | null
        if (saved && Number.isFinite(saved.startTime)) {
          startTime = saved.startTime
          seed = saved.seed
        } else sessionStorage.setItem(fixtureSessionKey, JSON.stringify({startTime, seed}))
      } catch {}
    }
    const companion = endless || v3 === 'endless' ? { speciesId: 212, formId: '212' } : undefined
    let round = createSurvivalRound(encounter.settings.survival, seed, companion)
    return {
      start: async (_id: string, reset?: boolean) => {
        if (reset) {
          startTime = Date.now()
          round = createSurvivalRound(encounter.settings.survival, 123, companion)
          if (fixtureSessionKey) {
            try { sessionStorage.setItem(fixtureSessionKey, JSON.stringify({startTime, seed:123})) } catch {}
          }
        }
        return {
          success: true,
          roundData: round,
          startTime,
          expiry: startTime + 7200000,
        }
      },
      complete: async (
        _id: string,
        success: boolean,
        _score?: number,
        _losses?: number,
        _rewards?: Record<string, number>,
        _objects?: string[],
        _drawing?: string,
        proof?: unknown,
      ) => {
        const verified = getVerifiedSurvivalResult(
          encounter.settings.survival,
          encounter.settings.timeLimit,
          round,
          startTime,
          Date.now(),
          proof,
          success,
        )
        setResult(
          verified
            ? success
              ? 'Verified win'
              : 'Verified loss'
            : 'Invalid result',
        )
        return {
          success: Boolean(verified),
          activitySuccess: Boolean(verified) && success,
          finalScore: verified?.score,
          summary: {},
          ...(!verified ? { error: 'Invalid replay' } : {}),
        }
      },
    }
  }, [encounter, endless, v3])
  return (
    <SWRConfig value={{ isPaused: () => true }}>
      <UserProvider
        initialGameData={
          {
            user: {
              id: 'ui-test',
              trainerName: 'Test trainer',
              icon: 'trainer-gb-red',
            },
            inventory: [],
            pokemon: [],
          } as unknown as RequirementData
        }
      >
        <AudioProvider>
          <div className="fixed inset-0 z-40">
            <SurvivalGame encounter={encounter} actions={actions} />
            <output className="sr-only" aria-label="Survival result">
              {result}
            </output>
          </div>
        </AudioProvider>
      </UserProvider>
    </SWRConfig>
  )
}
