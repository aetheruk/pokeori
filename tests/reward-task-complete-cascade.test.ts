import { beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { MOM_BANK_TASK_ID } from '@/data/mom-bank'

const transactionOptions = { req: {} as any }

let inventoryState: Record<string, number>
let pokedexState: Record<string, Record<string, any>>
let completedTasksState: Record<string, any>
let activityStatsState: Record<string, any>
let gameActivityStatsState: Record<string, any>
let tcgState: Record<string, number>
let bank: { balance: number; autoDeposit: boolean } | undefined

const payloadMock = {
  find: mock(async () => ({ docs: [] })),
  count: mock(async () => ({ totalDocs: 0 })),
  findByID: mock(async () => ({
    id: 'user-1',
    skills: {},
    currency: { pokedollars: 1000 },
    momBank: bank,
    unlockedBanners: ['lab'],
    unlockedIcons: ['trainer-red'],
    unlockedTitles: ['new-beginnings'],
  })),
  update: mock(async ({ data }) => data),
  create: mock(async ({ data }) => data),
}

const getInventoryMapMock = mock(async () => inventoryState)
const getPokedexMapMock = mock(async () => pokedexState)
const getCompletedTasksMapMock = mock(async () => completedTasksState)
const getTcgMapMock = mock(async () => tcgState)
const getActivityStatsMapMock = mock(async () => ({
  games: gameActivityStatsState,
  fieldResearch: activityStatsState,
}))
const setInventoryMapMock = mock(
  async (_payload: unknown, _userId: string, inventory: any) => {
    inventoryState = { ...inventory }
  },
)
const setPokedexMapMock = mock(
  async (_payload: unknown, _userId: string, pokedex: any) => {
    pokedexState = { ...pokedex }
  },
)
const setCompletedTasksMapMock = mock(
  async (_payload: unknown, _userId: string, completedTasks: any) => {
    completedTasksState = { ...completedTasks }
  },
)
const setTcgMapMock = mock(
  async (_payload: unknown, _userId: string, tcg: any) => {
    tcgState = { ...tcg }
  },
)

mock.module('@payload-config', () => ({
  default: {},
}))

mock.module('payload', () => ({
  getPayload: mock(async () => payloadMock),
}))

mock.module('@/utilities/weather', () => {
  const ensureWeather = mock(async () => ({
    slot: 1,
    updatedAt: new Date().toISOString(),
  }))
  return {
    ensureUserWeatherSlot: ensureWeather,
    ensureUserWeatherSlotForRead: ensureWeather,
    resolveRequirementWeather: mock(() => 'clear'),
  }
})

const actualUserState = await import('@/utilities/user-state')

mock.module('@/utilities/user-state', () => ({
  ...actualUserState,
  USER_STATE_COLLECTIONS: {
    inventory: 'user-inventory-items',
    pokedex: 'user-pokedex-entries',
    abilityDex: 'user-abilitydex-entries',
    tasks: 'user-task-progress',
    activityStats: 'user-activity-stats',
    tcg: 'user-tcg-cards',
    shopPurchases: 'user-shop-purchases',
  },
  getUserInventoryMap: getInventoryMapMock,
  getUserPokedexMap: getPokedexMapMock,
  getUserCompletedTasksMap: getCompletedTasksMapMock,
  getUserTcgMap: getTcgMapMock,
  getUserActivityStatsMap: getActivityStatsMapMock,
  setUserInventoryMap: setInventoryMapMock,
  setUserPokedexMap: setPokedexMapMock,
  setUserCompletedTasksMap: setCompletedTasksMapMock,
  setUserTcgMap: setTcgMapMock,
}))

describe('task_complete reward cascading', () => {
  beforeEach(() => {
    inventoryState = {}
    pokedexState = {}
    completedTasksState = {}
    activityStatsState = {}
    gameActivityStatsState = {}
    tcgState = {}
    bank = undefined
    payloadMock.find.mockClear()
    payloadMock.count.mockClear()
    payloadMock.findByID.mockClear()
    payloadMock.update.mockClear()
    payloadMock.create.mockClear()
    getInventoryMapMock.mockClear()
    getPokedexMapMock.mockClear()
    getCompletedTasksMapMock.mockClear()
    getTcgMapMock.mockClear()
    getActivityStatsMapMock.mockClear()
    setInventoryMapMock.mockClear()
    setPokedexMapMock.mockClear()
    setCompletedTasksMapMock.mockClear()
    setTcgMapMock.mockClear()
  })

  test('companion EV rewards update the entry-time owned Pokémon, recalculate stats, respect both EV caps, and report only granted EVs', async () => {
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')
    const { calculateStats } = await import('@/utilities/pokemon/pokemon-mechanics')
    const randomSpy = spyOn(Math,'random').mockReturnValue(0.9999)
    try {
      let companion: any = {
        id:'entry-companion',user:'user-1',speciesId:25,formId:'25',name:'Pikachu',
        level:50,nature:'hardy',gender:'female',rarity:'gold',isCompanion:false,
        ivs:{hp:31,attack:31,defense:31,specialAttack:31,specialDefense:31,speed:31},
        evs:{hp:8,attack:250,speed:250,defense:0,specialAttack:0,specialDefense:0},
      }
      const payload = {
        ...payloadMock,
        find:mock(async (query:any) => {
          if (query.collection !== 'pokemon') return {docs:[]}
          expect(query.where.and).toEqual([{user:{equals:'user-1'}},{id:{equals:'entry-companion'}}])
          return {docs:companion?[companion]:[]}
        }),
        update:mock(async (query:any)=>{
          if(query.collection==='pokemon')companion={...companion,...query.data}
          return query.data
        }),
      } as any
      const {summary}=await grantRewards('user-1',[
        {type:'active_companion_ev',targetId:'attack',quantity:10},
        {type:'active_companion_ev',targetId:'speed',quantity:10},
      ],{...transactionOptions,payload,activeCompanionId:'entry-companion'})
      expect(companion.evs.attack).toBe(252)
      expect(companion.evs.speed).toBe(250)
      expect(companion.stats).toEqual(calculateStats(companion).stats)
      expect(summary.companionEvs).toEqual([{
        pokemonId:'entry-companion',pokemonName:'Pikachu',formId:'25',rarity:'gold',
        female:true,stat:'attack',amount:2,
      }])
      expect(payload.update.mock.calls.filter(([q]:any[])=>q.collection==='pokemon')).toHaveLength(1)
      const none=await grantRewards('user-1',[{type:'active_companion_ev',targetId:'hp',quantity:10}],{...transactionOptions,payload,activeCompanionId:null})
      expect(none.summary.companionEvs).toEqual([])
      companion=null
      const missing=await grantRewards('user-1',[{type:'active_companion_ev',targetId:'hp',quantity:10}],{...transactionOptions,payload,activeCompanionId:'entry-companion'})
      expect(missing.summary.companionEvs).toEqual([])
    } finally {randomSpy.mockRestore()}
  })

  test('uses the reward settlement to split earned Pokédollars without touching other currencies', async () => {
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')
    completedTasksState[MOM_BANK_TASK_ID] = { count: 1 }
    bank = { balance: 400, autoDeposit: true }
    const { summary } = await grantRewards('user-1', [
      { type: 'currency', targetId: 'pokedollars', quantity: 50 },
      { type: 'currency', targetId: 'pokedollars', quantity: 53 },
      { type: 'currency', targetId: 'poke-miles', quantity: 50 },
    ], transactionOptions)
    expect(summary.currency).toEqual([
      { type: 'pokedollars', quantity: 78 },
      { type: 'poke-miles', quantity: 50 },
    ])
    expect(summary.notices?.map(({ id }) => id)).toContain('mom-bank-deposit')
    expect(payloadMock.update).toHaveBeenCalledWith(expect.objectContaining({
      ...transactionOptions,
      data: expect.objectContaining({
        currency: { pokedollars: 1078, 'poke-miles': 50 },
        momBank: { balance: 425, autoDeposit: true },
      }),
    }))
  })

  test('the secret Route 29 reward persists Marill and plays its scene only once', async () => {
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')
    const { route29MarillReward, route29MarillTaskId } = await import('@/data/route-29')
    const rewards = [route29MarillReward(15)]
    const options = { ...transactionOptions, skipDropChance: true }

    const first = await grantRewards('user-1', rewards, options)
    expect(completedTasksState[route29MarillTaskId]?.count).toBe(1)
    expect(first.summary.tasksCompleted).toEqual([])
    expect(first.summary.taskExitModals?.map((modal) => modal.title)).toEqual(['Not My Pokémon'])

    const second = await grantRewards('user-1', rewards, options)
    expect(completedTasksState[route29MarillTaskId]?.count).toBe(1)
    expect(second.summary.taskExitModals || []).toEqual([])
  })

  test('grants at most one copy of a unique Totem, even from a boosted reward', async () => {
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')
    const reward = { type: 'item' as const, targetId: 'onix-totem-1', quantity: { min: 3, max: 3 } }

    const first = await grantRewards('user-1', [reward, reward], transactionOptions)
    expect(inventoryState['onix-totem-1']).toBe(1)
    expect(first.summary.items).toEqual([{ id: 'onix-totem-1', name: 'Onix Totem (1)', quantity: 1 }])

    const next = await grantRewards('user-1', [reward], transactionOptions)
    expect(inventoryState['onix-totem-1']).toBe(1)
    expect(next.summary.items).toEqual([])
  })

  test('grants rewards owned by a task completed from an activity reward', async () => {
    activityStatsState = {
      'rock-tunnel-b1f-se-field-observation': { wins: 5 },
    }
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')

    const { summary } = await grantRewards('user-1', [
      {
        type: 'task_complete',
        targetId: 'rock-tunnel-dead-end-supplies',
        dropChance: 100,
        secret: true,
      },
    ], transactionOptions)

    expect(summary.items).toContainEqual({
      id: 'battle-potion',
      name: 'Potion',
      quantity: 5,
    })
    expect(summary.tasksCompleted).toEqual([])
    expect(completedTasksState['rock-tunnel-dead-end-supplies']?.count).toBe(1)
    expect(inventoryState['battle-potion']).toBe(5)
  })

  test('awards the Mt. Moon Easier Mining unlock once across per-item rewards', async () => {
    gameActivityStatsState = { 'mt-moon-mining': { wins: 5 } }
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')

    const { summary } = await grantRewards('user-1', [
      {
        type: 'task_complete',
        targetId: 'mt-moon-easier-mining-unlocked',
        dropChance: 100,
      },
      {
        type: 'task_complete',
        targetId: 'mt-moon-easier-mining-unlocked',
        dropChance: 100,
      },
    ], transactionOptions)

    expect(completedTasksState['mt-moon-easier-mining-unlocked']?.count).toBe(1)
    expect(summary.tasksCompleted).toEqual([
      {
        id: 'mt-moon-easier-mining-unlocked',
        name: 'Easier Mining',
      },
    ])
  })

  test('only lists newly unlocked icons in the reward summary', async () => {
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')

    const { summary } = await grantRewards('user-1', [
      { type: 'icon', targetId: 'trainer-red', dropChance: 100 },
      { type: 'icon', targetId: 'cyclist-f', dropChance: 100 },
    ], transactionOptions)

    expect(summary.icons).toEqual([
      expect.objectContaining({ id: 'cyclist-f', name: 'Cyclist' }),
    ])
  })

  test('Crumbling Wall pays through standard capture rewards and unlocks Break Through only once', async () => {
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')
    const { getRockSmashCaptureRewards } = await import('@/utilities/research/rock-smash-capture')
    const {
      JOHTO_DARK_CAVE_BREAK_THROUGH_TASK_ID: milestone,
      JOHTO_DARK_CAVE_CRUMBLING_ROCKS_TASK_ID: discovery,
      JOHTO_ROCK_SMASH_GAME_ID: gameId,
    } = await import('@/data/johto-crystal-investigation')
    completedTasksState[discovery] = { taskId: discovery, count: 1 }
    gameActivityStatsState[gameId] = { wins: 8 }
    const recordWin = async (id: string) => { gameActivityStatsState[id].wins += 1 }
    const settle = async (caught: boolean) => {
      const rewards = await getRockSmashCaptureRewards(gameId, caught, recordWin)
      return rewards.length ? (await grantRewards('user-1', rewards, transactionOptions)).summary : null
    }

    const random = spyOn(Math, 'random').mockReturnValue(0.049)
    try {
      expect(await settle(false)).toBeNull()
      expect(random).not.toHaveBeenCalled()
      expect(gameActivityStatsState[gameId].wins).toBe(8)
      expect(inventoryState).toEqual({})
      const firstCatch = await settle(true)
      expect(firstCatch?.taskExitModals).toEqual([])
      const earnedShards = { 'red-shard': 1, 'blue-shard': 1, 'green-shard': 1, 'yellow-shard': 1 }
      expect(inventoryState).toEqual(earnedShards)
      random.mockReturnValue(0.051)
      expect((await settle(true))?.taskExitModals?.map(({ title }) => title)).toEqual(['Break Through'])
      expect((await settle(true))?.taskExitModals).toEqual([])
      expect(completedTasksState[milestone]?.count).toBe(1)
      expect(inventoryState).toEqual(earnedShards)
    } finally {
      random.mockRestore()
    }
  })

  test('The Dunnest Sparce grants and reports 30 research XP for all three forms', async () => {
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')
    const { cherrygroveCityTasks } = await import('@/data/tasks/entries/cherrygrove-city')
    const task = cherrygroveCityTasks.find((entry) => entry.id === 'cherrygrove-the-dunnest-sparce')!

    const { summary } = await grantRewards('user-1', task.rewards, transactionOptions)
    expect(summary.researchXp?.map(({ formId, amount }) => ({ formId, amount }))).toEqual([
      { formId: '206', amount: 30 },
      { formId: '982', amount: 30 },
      { formId: '10255', amount: 30 },
    ])
    expect(pokedexState['206']?.['206']?.researchXp).toBe(30)
    expect(pokedexState['982']?.['982']?.researchXp).toBe(30)
    expect(pokedexState['982']?.['10255']?.researchXp).toBe(30)
  })

  test('queues exit modals and research XP from cascaded task rewards', async () => {
    activityStatsState = {
      'rock-tunnel-1f-ne-field-observation': { wins: 10 },
    }
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')

    const { summary } = await grantRewards('user-1', [
      {
        type: 'task_complete',
        targetId: 'rock-tunnel-geodude-ladder',
        dropChance: 100,
        secret: true,
      },
    ], transactionOptions)

    expect(summary.taskExitModals?.[0]?.title).toBe("Huh, What's That?")
    expect(summary.researchXp).toContainEqual(
      expect.objectContaining({
        formId: '74',
        formName: 'Geodude',
        amount: 30,
      }),
    )
    expect(completedTasksState['rock-tunnel-geodude-ladder']?.count).toBe(1)
    expect(pokedexState['74']?.['74']?.researchXp).toBe(30)
  })

  test('combines research XP rewards for the same Pokemon form', async () => {
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')

    const { summary } = await grantRewards('user-1', [
      { type: 'pokemon_research_xp', targetId: '19', quantity: 2 },
      { type: 'pokemon_research_xp', targetId: '19', quantity: 3 },
    ], transactionOptions)

    expect(summary.researchXp).toEqual([
      {
        formId: '19',
        formName: 'Rattata',
        amount: 5,
        isCompanion: false,
        oldExperience: 0,
        newExperience: 5,
        oldLevel: 0,
        newLevel: 0,
      },
    ])
    expect(pokedexState['19']?.['19']?.researchXp).toBe(5)
  })

  test('pokemon rewards roll a natural ability unless explicitly authored', async () => {
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')

    await grantRewards('user-1', [
      {
        type: 'pokemon',
        targetId: '1',
        pokemonData: { level: 5 },
      },
      {
        type: 'pokemon',
        targetId: '1',
        pokemonData: { level: 5, ability: 'chlorophyll' },
      },
    ], transactionOptions)

    const createdPokemon = payloadMock.create.mock.calls
      .filter(([args]) => args.collection === 'pokemon')
      .map(([args]) => args.data)

    expect(createdPokemon[0]).toMatchObject({
      speciesId: 1,
      formId: '1',
      ability: 'overgrow',
    })
    expect(createdPokemon[1]).toMatchObject({
      speciesId: 1,
      formId: '1',
      ability: 'chlorophyll',
    })
  })

  test('the Mt. Moon Pokémon reward stores its independent release lock', async () => {
    const { mtMoonTasks } = await import('@/data/tasks/entries/mt-moon')
    const { resolveTaskPokemonOrigin } = await import('@/utilities/pokemon/origin')
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')
    const task = mtMoonTasks.find((entry) => entry.id === 'magikarp-secret-deal')!
    const gift = task.rewards.find((entry) => entry.type === 'pokemon')!
    await grantRewards('user-1', [{
      ...gift,
      pokemonData: { ...gift.pokemonData, ...resolveTaskPokemonOrigin(task, gift) },
    }], { ...transactionOptions, skipDropChance: true })

    const [created] = payloadMock.create.mock.calls.filter(([args]) => args.collection === 'pokemon')
    expect(created?.[0].data).toMatchObject({
      speciesId: 129,
      obtainedSourceId: 'magikarp-secret-deal',
      rarity: 'shadow',
      releaseLocked: true,
    })
    expect(created?.[0].data).not.toHaveProperty('nameLocked')
  })

  test('egg rewards create the requested variant egg', async () => {
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')

    const { summary } = await grantRewards('user-1', [
      {
        type: 'egg',
        eggData: {
          rarity: 'galactic',
          sourceLocation: 'Celadon Day Care',
        },
      },
    ], transactionOptions)

    const createdEgg = payloadMock.create.mock.calls
      .map(([args]) => args)
      .find((args) => args.collection === 'user-eggs')?.data

    expect(createdEgg).toMatchObject({
      user: 'user-1',
      rarity: 'galactic',
      sourceLocation: 'Celadon Day Care',
      status: 'incubating',
    })
    expect(summary.eggs).toContainEqual(
      expect.objectContaining({ rarity: 'galactic' }),
    )
  })

  test('guild XP crosses ranks and applies every automatic unlock silently', async () => {
    const { grantRewards } = await import('@/utilities/rewards/reward-logic')

    const { summary } = await grantRewards('user-1', [
      {
        type: 'guild_membership',
        targetId: 'fuchsia-research-guild',
      },
      {
        type: 'guild_xp',
        targetId: 'fuchsia-research-guild',
        quantity: 250,
      },
    ], transactionOptions)

    expect(summary.guildExperience).toContainEqual(
      expect.objectContaining({
        guildId: 'fuchsia-research-guild',
        amount: 250,
        oldRank: 1,
        newRank: 3,
      }),
    )
    expect(summary.guildRankUps?.map((entry) => entry.newRank)).toEqual([1, 2, 3])
    expect(completedTasksState['safari-extra-habitat-field-notes']?.count).toBe(1)
    expect(completedTasksState['safari-stamina-notes']?.count).toBe(1)
    expect(summary.taskExitModals).toEqual([])
    expect(payloadMock.update.mock.calls.at(-1)?.[0].data.guilds).toMatchObject({
      'fuchsia-research-guild': {
        rank: 3,
        xp: 250,
        rewardedThroughRank: 3,
      },
    })
  })

  test('lazily skips unrelated DB reads when granting a simple item reward and no random-event roll matches', async () => {
    const randomSpy = spyOn(Math, 'random').mockReturnValue(0.9999)
    try {
      const { grantRewards } = await import('@/utilities/rewards/reward-logic')
      const { summary } = await grantRewards(
        'user-1',
        [{ type: 'item', targetId: 'poke-ball', quantity: 2 }],
        transactionOptions,
      )

      expect(summary.items).toContainEqual(
        expect.objectContaining({ id: 'poke-ball', quantity: 2 }),
      )
      expect(getInventoryMapMock).toHaveBeenCalledTimes(1)
      expect(payloadMock.find).not.toHaveBeenCalled()
      expect(getPokedexMapMock).not.toHaveBeenCalled()
      expect(getCompletedTasksMapMock).not.toHaveBeenCalled()
      expect(getTcgMapMock).not.toHaveBeenCalled()
      expect(getActivityStatsMapMock).not.toHaveBeenCalled()
    } finally {
      randomSpy.mockRestore()
    }
  })

  test('skips all six lazy collection reads for currency/xp rewards when no random-event roll matches', async () => {
    const randomSpy = spyOn(Math, 'random').mockReturnValue(0.9999)
    try {
      const { grantRewards } = await import('@/utilities/rewards/reward-logic')
      const { summary } = await grantRewards(
        'user-1',
        [
          { type: 'currency', targetId: 'crystals', quantity: 20 },
          { type: 'xp', targetId: 'researcher', quantity: 15 },
        ],
        transactionOptions,
      )

      expect(summary.currency).toContainEqual(
        expect.objectContaining({ type: 'crystals', quantity: 20 }),
      )
      expect(summary.xp.researcher).toBe(15)
      expect(payloadMock.find).not.toHaveBeenCalled()
      expect(getInventoryMapMock).not.toHaveBeenCalled()
      expect(getPokedexMapMock).not.toHaveBeenCalled()
      expect(getCompletedTasksMapMock).not.toHaveBeenCalled()
      expect(getTcgMapMock).not.toHaveBeenCalled()
      expect(getActivityStatsMapMock).not.toHaveBeenCalled()
    } finally {
      randomSpy.mockRestore()
    }
  })
})
