'use client'
import { useMemo, useState } from 'react'
import { SWRConfig } from 'swr'
import { SurvivalGame } from '@/app/(frontend)/game/research/encounter/survival'
import { AudioProvider } from '@/context/AudioContext'
import { UserProvider } from '@/context/UserContext'
import {
  survivalGames,
  meadowSurvivalSettings,
  meadowEndlessSurvivalSettings,
  meadowSurvivalV3Settings,
  meadowEndlessSurvivalV3Settings,
  meadowSurvivalV4Settings,
  SURVIVAL_HUNT_TEST_ID,
  SURVIVAL_CONTAINMENT_TEST_ID,
  SURVIVAL_DEFEND_TEST_ID,
} from '@/data/games/survival'
import type { SurvivalGameConfig } from '@/data/games/survival/types'
import {
  createSurvivalRound,
  getVerifiedSurvivalResult,
} from '@/utilities/research/survival'
import type { RequirementData } from '@/utilities/requirements'

export type SurvivalV4FixtureMode = false | 'full' | 'endless' | 'hunt' | 'containment' | 'defend' | 'build' | 'shadow-stress'

export function SurvivalFixture({
  quick = false,
  evolution = false,
  endless = false,
  rarity = false,
  v3 = false,
  v4 = false,
}: {
  quick?: boolean
  evolution?: boolean
  endless?: boolean
  rarity?: boolean
  v3?: false | 'full' | 'quick' | 'geometry' | 'endless' | 'build' | 'stress' | 'stress-pickups'
  v4?: SurvivalV4FixtureMode
}) {
  const encounter = useMemo<SurvivalGameConfig>(
    () => {
      if (v4 === 'full') return survivalGames[0]
      if (v4 === 'endless') return survivalGames[1]
      if (v4 === 'shadow-stress') {
        const tower = survivalGames.find(game => game.id === SURVIVAL_CONTAINMENT_TEST_ID)!
        return {
          ...tower,
          id:'survival-v4-shadow-stress-fixture',
          settings:{
            timeLimit:18,
            survival:{
              ...tower.settings.survival,
              v4:{...tower.settings.survival.v4,objective:undefined},
              maxLevel:1,startingEnergy:0,maxEnemies:60,
              evolutionLevels:undefined,arenaEvents:[],requireBossDefeat:false,
              enemyGroups:['92','93','104','96','105','94'].map((formId,i)=>({
                formId,rarity:'shadow',start:0,count:10,gapTicks:1,hp:500,
                speed:12+i,damage:1,energy:0,behavior:i%2?'chase':'phase',
              })),
            },
          },
        }
      }
      if (v4 === 'hunt' || v4 === 'containment' || v4 === 'defend') {
        const id = v4 === 'hunt' ? SURVIVAL_HUNT_TEST_ID : v4 === 'containment' ? SURVIVAL_CONTAINMENT_TEST_ID : SURVIVAL_DEFEND_TEST_ID
        const authored = survivalGames.find(game => game.id === id)!
        const source = authored.settings.survival
        const base = {
          ...source,
          maxLevel:1,
          startingEnergy:0,
          evolutionLevels:undefined,
          requireBossDefeat:false,
          arenaEvents:[],
        }
        // Short local-only deterministic scenarios exercise the real objective,
        // geometry and settlement without a lengthy setup before each test.
        return {
          ...authored,
          id:`survival-v4-${v4}-fixture`,
          settings:{
            timeLimit:v4 === 'hunt' ? 18 : 12,
            survival:v4 === 'hunt' ? {
              ...base,
              enemyGroups:[
                { formId:'76', boss:true, bossId:'golem', start:0, count:1, gapTicks:1,
                  hp:1000, speed:24, damage:1, energy:0, behavior:'roll' },
                { formId:'41', start:0, count:8, gapTicks:4, hp:40, speed:14,
                  damage:1, energy:0, behavior:'chase' },
              ],
            } : v4 === 'containment' ? {
              ...base,
              v4:{
                ...source.v4,
                playerSpawn:{x:4,y:8},
                objective:{
                  kind:'containment',rifts:[{x:4,y:8},{x:4,y:10}],
                  chargeTicks:20,radius:60,
                },
              },
              enemyGroups:[
                {formId:'92',rarity:'shadow',start:0,count:8,gapTicks:3,hp:12,speed:12,damage:1,energy:0,behavior:'phase'},
              ],
            } : {
              ...base,
              v4:{
                ...source.v4,
                objective:{kind:'defend',x:5,y:1,hp:220,label:'Celebi',targetPercent:100,appearance:{formId:'251'}},
              },
              enemyGroups:[
                {formId:'13',start:0,count:18,gapTicks:2,hp:30,speed:24,damage:4,energy:0,behavior:'chase'},
                {formId:'15',start:3,count:5,gapTicks:4,hp:35,speed:18,damage:5,energy:0,behavior:'ranged'},
              ],
            },
          },
        }
      }
      if (v4 === 'build') return {
        ...survivalGames[0],
        id:'survival-v4-build-fixture',
        settings:{
          timeLimit:12,
          survival:{
            ...meadowSurvivalV4Settings,
            v3:{startingRerolls:5},
            v4:{auxiliarySlots:3},
            fallbackFormId:'1',
            useCompanion:false,
            startingEnergy:40,
            maxLevel:9,
            energyPerLevel:1,
            energyLevelGrowth:0,
            energyLevelAcceleration:0,
            evolutionLevels:{branch:2,mastery:3},
            requireBossDefeat:false,
            arenaEvents:[],
            enemyGroups:[{formId:'19',start:0,count:8,gapTicks:8,hp:10,speed:15,damage:1,energy:1,behavior:'chase'}],
          },
        },
      }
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
      if (v3 === 'full') return {...survivalGames[0],settings:{timeLimit:90,survival:meadowSurvivalV3Settings}}
      if (v3 === 'endless') return {...survivalGames[1],settings:{timeLimit:1800,survival:meadowEndlessSurvivalV3Settings}}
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
    [quick, evolution, endless, rarity, v3, v4],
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
    const companion = endless || v3 === 'endless' || v4 === 'endless' ? { speciesId: 212, formId: '212' } : undefined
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
  }, [encounter, endless, v3, v4])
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
