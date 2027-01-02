import { z } from 'zod'
import { getItemById } from '@/data/items'
import { validateRingSettings } from '@/utilities/research/ring-battle'
import { validatePinballSettings } from '@/utilities/research/pinball'
import { getPokemonForm } from '@/utilities/pokemon/pokedex'
import { validateSurvivalSettings } from '@/utilities/research/survival'
import { SURVIVAL_V4_BOSS_IDS } from '@/utilities/research/survival-bosses'
import { validateMazeSettings } from '@/utilities/research/maze-chase'
import { validateDefenceSettings } from '@/utilities/research/tower-defence'
import { evaluateCircuit } from '@/utilities/research/magnemite-circuit'
import { validateWebRouting } from '@/utilities/research/web-routing'
import { isPokemonRarityId } from '@/utilities/pokemon/rarity-effects'
import { isPokemonEvStat } from '@/utilities/pokemon/evs'
import { validChessRoster } from './auto-chess/catalogue'
import { GRID_TILE_PALETTE_IDS, getGridTilePalette, gridFloorRenderConfigSchema, gridObjectPlacementSchema, gridPokemonAppearanceSchema, isGridBackWallOnly } from './grid-tiles'

const gridTilePaletteIdSchema = z.enum(GRID_TILE_PALETTE_IDS as [string, ...string[]])

const currencyTypeSchema = z.enum([
  'crystals',
  'mega-shards',
  'pokedollars',
  'fun-tokens',
  'battle-points',
  'berry-powder',
  'prof-scrip',
  'league-ticket',
])

const taskIconSchema = z.object({
  type: z.enum(['item', 'pokemon', 'trainer', 'local', 'lucide']),
  id: z.string().min(1),
})

const statRequirementsSchema = z
  .object({
    hp: z.number().optional(),
    attack: z.number().optional(),
    defense: z.number().optional(),
    specialAttack: z.number().optional(),
    specialDefense: z.number().optional(),
    speed: z.number().optional(),
  })
  .strict()

const pokemonCriteriaSchema = z
  .object({
    type: z.string().optional(),
    speciesId: z.number().int().positive().optional(),
    region: z.union([z.string(), z.array(z.string())]).optional(),
    location: z.union([z.string(), z.array(z.string())]).optional(),
    locationId: z.union([z.string(), z.array(z.string())]).optional(),
    ballType: z.string().optional(),
    minLevel: z.number().int().min(1).max(100).optional(),
    maxLevel: z.number().int().min(1).max(100).optional(),
    size: z.enum(['XS', 'S', 'L', 'XL', 'XXL', 'XXXL']).optional(),
    shiny: z.boolean().optional(),
    rarity: z.string().refine(isPokemonRarityId, 'Invalid Pokemon rarity').optional(),
    isShadow: z.boolean().optional(),
    isRadiant: z.boolean().optional(),
    identified: z.boolean().optional(),
    partner: z.boolean().optional(),
    firstPartner: z.boolean().optional(),
    form: z.string().optional(),
    formId: z.string().optional(),
    stats: statRequirementsSchema.optional(),
    ivs: statRequirementsSchema.optional(),
    evs: statRequirementsSchema.optional(),
  })
  .strict()

const battleTeamCheckSchema = z
  .object({
    position: z.union([z.number().int().min(1).max(6), z.literal('any'), z.literal('all')]),
    speciesId: z.number().int().positive().optional(),
    formId: z.string().optional(),
    type: z.string().optional(),
    typeExceptionAbilityId: z.string().min(1).optional(),
    typeExceptionItemId: z.string().min(1).optional(),
    region: z.union([z.string(), z.array(z.string())]).optional(),
    location: z.union([z.string(), z.array(z.string())]).optional(),
    locationId: z.union([z.string(), z.array(z.string())]).optional(),
    stats: statRequirementsSchema.optional(),
    qty: z.number().int().positive().optional(),
  })
  .strict()

export const taskConditionSchema: z.ZodType<any> = z.lazy(() =>
  z
    .object({
      type: z.enum([
        'user_level',
        'item_owned',
        'egg_owned',
        'currency_owned',
        'mom_bank_balance',
        'pokemon_owned',
        'card_collected_total',
        'card_collected_set',
        'card_collected_specific',
        'sketched_moves_total',
        'pokedex_seen_total',
        'pokedex_caught_total',
        'pokedex_seen_specific',
        'pokedex_caught_specific',
        'task_completed',
        'task_active',
        'time_range',
        'date_range',
        'battle_result',
        'location_encounter_result',
        'location_catch_streak',
        'game_result',
        'field_research_result',
        'expedition_result',
        'power_usage',
        'total_evolutions',
        'voyage_completed',
        'skill_level',
        'guild_rank',
        'user_banner',
        'user_icon',
        'user_title',
        'title_owned',
        'battle_team',
        'companion',
        'research_level',
        'research_level_total',
        'total_battles_won',
        'kid_mode',
        'daily_catch',
        'daily_battle',
        'daily_card',
        'daily_crystalize',
        'daily_activity',
        'daily_not_completed',
        'weather',
        'roll',
        'any_of',
      ]),
      targetId: z.union([z.string(), z.number(), z.array(z.string())]).optional(),
      count: z.number().optional(),
      progress: z.number().optional(),
      consume: z.boolean().optional(),
      unique: z.boolean().optional(),
      secret: z.boolean().optional(),
      pokemonCriteria: pokemonCriteriaSchema.optional(),
      battleTeamCheck: battleTeamCheckSchema.optional(),
      companionCheck: pokemonCriteriaSchema.optional(),
      battleStatus: z.enum(['win', 'loss']).optional(),
      expeditionStatus: z.enum(['completed', 'failed']).optional(),
      timeRange: z.object({ start: z.string(), end: z.string() }).optional(),
      dateRange: z.object({ start: z.string(), end: z.string() }).optional(),
      powerType: z
        .enum(['tera', 'mega', 'z-move', 'dynamax', 'shout', 'victory', 'weather', 'circadian'])
        .optional(),
      battleType: z.enum(['wild', 'trainer']).optional(),
      dailyActivity: z
        .object({
          kind: z.enum([
            'catch',
            'battle_win',
            'game_win',
            'field_research_win',
            'fishing_catch',
            'craft_success',
            'shop_purchase',
            'voyage_success',
            'card_collected',
            'card_crystalized',
          ]),
          sourceIds: z.array(z.string()).optional(),
        })
        .optional(),
      level: z.number().optional(),
      inverse: z.boolean().optional(),
      label: z.string().optional(),
      conditions: z.array(taskConditionSchema).optional(),
    })
    .strict()
    .refine((condition) => condition.type !== 'location_catch_streak' || (
      typeof condition.targetId === 'string' &&
      condition.targetId.trim().length > 0 &&
      Number.isSafeInteger(condition.count) &&
      (condition.count ?? 0) > 0
    ), 'A catch streak requires one catch location ID and a positive integer count')
    .refine((condition) => condition.type !== 'mom_bank_balance' || (
      Number.isSafeInteger(condition.count) &&
      (condition.count ?? 0) > 0 &&
      !condition.consume
    ), 'A savings requirement needs a positive whole-number minimum and does not deduct funds'),
)

export const rewardSchema = z
  .object({
    type: z.enum([
      'item',
      'pokemon',
      'card',
      'xp',
      'currency',
      'task_complete',
      'banner',
      'icon',
      'title',
      'increase_max_pokemon',
      'increase_max_boxes',
      'pokemon_research_xp',
      'pokemon_experience',
      'active_companion_ev',
      'guild_membership',
      'guild_xp',
      'egg',
    ]),
    targetId: z.union([z.string(), z.number()]).optional(),
    skill: z.string().optional(),
    quantity: z.union([z.number(), z.object({ min: z.number(), max: z.number() })]).optional(),
    cardDrawParams: z.record(z.string(), z.unknown()).optional(),
    requirements: z.array(taskConditionSchema).optional(),
    dropChance: z.number().min(0).max(100).optional(),
    guaranteed: z.boolean().optional(),
    secret: z.boolean().optional(),
    suppressExitModal: z.boolean().optional(),
    label: z.string().optional(),
    icon: taskIconSchema.optional(),
    pokemonData: z.record(z.string(), z.unknown()).optional(),
    eggData: z
      .object({
        rarity: z.string().refine(isPokemonRarityId, 'Invalid Pokemon rarity').optional(),
        sourceResearchId: z.string().optional(),
        sourceBackground: z.string().optional(),
        sourceRegion: z.string().optional(),
        sourceLocation: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()

const verifiedScoreRewardsSchema = z.object({
  milestonesOnce: z.boolean().optional(),
  milestones:z.array(z.object({
    score:z.number().int().positive().max(10_000_000),
    rewards:z.array(rewardSchema).min(1).max(20),
  }).strict()).max(50).optional(),
  repeatingRewards:z.array(z.object({
    everyScore:z.number().int().positive().max(10_000_000),
    rewards:z.array(rewardSchema).min(1).max(20),
    maxOccurrences:z.number().int().min(1).max(1000).optional(),
  }).strict()).max(20).optional(),
}).strict().superRefine((settings,ctx)=>{
  const scores=(settings.milestones ?? []).map(m=>m.score)
  if(new Set(scores).size!==scores.length)ctx.addIssue({code:'custom',path:['milestones'],message:'Duplicate milestone scores'})
  for(const key of ['milestones','repeatingRewards'] as const)
    for(const [index,entry] of (settings[key]??[]).entries())
      for(const [rewardIndex,reward] of entry.rewards.entries())
        if(reward.type==='active_companion_ev'&&!isPokemonEvStat(reward.targetId))ctx.addIssue({code:'custom',path:[key,index,'rewards',rewardIndex,'targetId'],message:'Use a valid companion EV stat'})
})

const skillXpSchema = z
  .object({
    skill: z.enum(['catching', 'battling', 'researching', 'artisan']),
    level: z.number().int().min(1).max(100),
  })
  .strict()

const baseGameSchema = z.object({
  id: z.string().min(1),
  gameType: z.string().min(1),
  hide: z.string().optional(),
  name: z.string().min(1),
  description: z.string(),
  category: z.string().min(1),
  subCategory: z.string().optional(),
  icon: taskIconSchema,
  requirements: z.array(taskConditionSchema),
  criteria: z.array(taskConditionSchema).optional(),
  rewards: z.array(rewardSchema),
  overrides: z.string().optional(),
  background: z.string().optional(),
  music: z.string().optional(),
  daily: z.boolean().optional(),
  isEligibleForReplay: z.boolean().optional(),
  isRandomEvent: z.boolean().optional(),
  skillXp: skillXpSchema.optional(),
})

const commonKnowledgeSettings = z
  .object({
    target: z.number().int().positive().optional(),
    targetMissMessage: z.string().optional(),
    pokemonPool: z.array(z.number().int().positive()).optional(),
    itemPool: z.array(z.string()).optional(),
    optionsPool: z.array(z.number().int().positive()).optional(),
    timeLimit: z.number().positive().optional(),
    winRate: z.number().positive().optional(),
    successThreshold: z.number().positive().optional(),
    death: z.boolean().optional(),
    lose_points: z.number().nonnegative().optional(),
  })
  .passthrough()

const rockPushPositionSchema = z
  .object({
    x: z.number().int().min(0).max(50),
    y: z.number().int().min(0).max(50),
  })
  .strict()


const webColourSchema = z.enum(['red', 'blue', 'green', 'amber'])
const webRoomSchema = z.object({
  id: z.string().min(1).max(80),
  platforms: z.array(rockPushPositionSchema).min(1),
  strands: z.array(rockPushPositionSchema.extend({
    axis: z.enum(['horizontal', 'vertical']),
    condition: z.object({ colour: webColourSchema, value: z.boolean() }).strict().optional(),
  }).strict()),
  doors: z.array(rockPushPositionSchema.extend({
    targetRoom: z.string().min(1).max(80),
    target: rockPushPositionSchema,
    direction: z.enum(['up','down','left','right']),
  }).strict()),
  switches: z.array(rockPushPositionSchema.extend({ colour: webColourSchema }).strict()),
  finish: rockPushPositionSchema.optional(),
}).strict()
const webRoutingSchema = z.object({
  size: z.number().int().min(6).max(15),
  rooms: z.array(webRoomSchema).min(1).max(20),
  startRoom: z.string().min(1),
  start: rockPushPositionSchema,
  initialFlags: z.object({ red: z.boolean(), blue: z.boolean(), green: z.boolean(), amber: z.boolean() }).strict(),
  finishSpriteId: z.string().min(1),
}).strict().superRefine((routing, ctx) => {
  for (const message of validateWebRouting(routing)) ctx.addIssue({ code: 'custom', message })
})

const voltorbGridPositionSchema = z
  .object({
    x: z.number().int().min(0).max(30),
    y: z.number().int().min(0).max(30),
  })
  .strict()

const voltorbGridVoltorbSchema = voltorbGridPositionSchema
  .extend({
    id: z.string().min(1).max(80).optional(),
    blastRadius: z.number().int().positive().max(20).optional(),
  })
  .strict()

const voltorbGridProtectedPokemonSchema = voltorbGridPositionSchema
  .extend({
    id: z.string().min(1).max(80).optional(),
    speciesId: z.number().int().positive(),
    formId: z.string().min(1).max(80).optional(),
  })
  .strict()

const magnemiteCircuitTileSchema = voltorbGridPositionSchema
  .extend({
    type: z.enum(['straight', 'corner', 'tee', 'cross']),
    rotation: z.number().int().min(0).max(3).optional(),
    locked: z.boolean().optional(),
  })
  .strict()

const magnemiteCircuitTargetSchema = voltorbGridPositionSchema
  .extend({
    formId: z.string().min(1).max(80).optional(),
    sprite: z.string().min(1).optional(),
    charge: z.number().int().min(1).max(99).optional(),
  })
  .strict()

const magnemiteChargeNodeSchema = magnemiteCircuitTargetSchema.extend({
  charge: z.number().int().min(1).max(99),
})

function addGridPositionBoundsIssues(
  ctx: z.RefinementCtx,
  gridSize: { cols: number; rows: number },
  positions: Array<{ label: string; position: { x: number; y: number } }>,
  message: string,
) {
  positions.forEach(({ label, position }) => {
    if (position.x >= gridSize.cols || position.y >= gridSize.rows) {
      ctx.addIssue({
        code: 'custom',
        path: label.split('.'),
        message,
      })
    }
  })
}

const rockPushPrizeSchema = rockPushPositionSchema
  .extend({
    id: z.string().min(1).max(80).optional(),
    itemId: z.string().min(1),
    quantity: z.number().int().positive().optional(),
    reward: rewardSchema.optional(),
    bonusRewards: z.array(rewardSchema).optional(),
    requirements: z.array(taskConditionSchema).optional(),
  })
  .strict()

const rockPushExitSchema = rockPushPositionSchema.extend({ wallSide: z.enum(['left', 'right']).optional() })

const rockPushTeleporterSchema = rockPushExitSchema
  .extend({
    id: z.string().min(1).max(80),
    target: rockPushPositionSchema.extend({
      screen: z.string().min(1).max(80).optional(),
    }),
    oneWay: z.boolean().optional(),
  })
  .strict()

const sideWallEdgesSchema = z.array(z.enum(['left', 'right'])).max(2).refine((edges) => new Set(edges).size === edges.length, 'Side wall edges must be unique')

const rockPushScreenSchema = z
  .object({
    id: z.string().min(1).max(80),
    tilePaletteId: gridTilePaletteIdSchema.optional(),
    floorVariation: gridFloorRenderConfigSchema.optional(),
    sideWallEdges: sideWallEdgesSchema.optional(),
    grid_size: z.number().int().min(6).max(15).optional(),
    boulders: z.array(rockPushPositionSchema).optional(),
    holes: z.array(rockPushPositionSchema).optional(),
    barriers: z.array(rockPushPositionSchema).optional(),
    ice: z.array(rockPushPositionSchema).optional(),
    wallGoalSprite: z.string().optional(),
    winTiles: z.array(rockPushExitSchema).optional(),
    teleporters: z.array(rockPushTeleporterSchema).optional(),
    prizes: z.array(rockPushPrizeSchema).optional(),
    objects: z.array(gridObjectPlacementSchema).optional(),
  })
  .strict()

const fieldObservationItemDropSchema = z
  .object({
    id: z.string().min(1).max(80),
    itemId: z.string().min(1),
    reward: rewardSchema.optional(),
    label: z.string().optional(),
    dropChance: z.number().min(0).max(100),
    guaranteed: z.boolean().optional(),
    secret: z.boolean().optional(),
    quantity: z
      .union([
        z.number().int().positive(),
        z
          .object({
            min: z.number().int().positive(),
            max: z.number().int().positive(),
          })
          .refine((range) => range.max >= range.min, {
            message: 'max must be greater than or equal to min',
          }),
      ])
      .optional(),
    requirements: z.array(taskConditionSchema).optional(),
  })
  .strict()

const costSchema = z.object({
  currencyType: currencyTypeSchema,
  amount: z.number().positive(),
})

const undergroundMiningLootItemSchema = z.object({
  itemId: z.string().min(1),
  size: z.object({
    width: z.number().int().positive().max(8),
    height: z.number().int().positive().max(8),
  }),
  quantity: fieldObservationItemDropSchema.shape.quantity,
  requirements: z.array(taskConditionSchema).optional(),
}).strict()

const pachinkoPegSchema = z
  .object({
    x: z.number().nonnegative(),
    y: z.number().nonnegative(),
    radius: z.number().positive().optional(),
    isBouncer: z.boolean().optional(),
  })
  .strict()

const pachinkoBucketSchema = z
  .object({
    id: z.string().min(1),
    kind: z.enum(['prize', 'jackpot', 'bonus']).optional(),
    x: z.number().nonnegative(),
    y: z.number().nonnegative(),
    width: z.number().positive(),
    height: z.number().positive(),
    label: z.string().min(1).optional(),
    color: z.string().min(1).optional(),
    icon: taskIconSchema.optional(),
    rewards: z.array(rewardSchema),
  })
  .strict()

const pachinkoObstacleSchema = z
  .object({
    x: z.number().nonnegative(),
    y: z.number().nonnegative(),
    width: z.number().positive(),
    height: z.number().positive(),
    angle: z.number().optional(),
    isStatic: z.boolean().optional(),
    bounce: z.number().nonnegative().optional(),
    friction: z.number().nonnegative().optional(),
  })
  .strict()

const pachinkoBoardSchema = z
  .object({
    width: z.number().positive(),
    height: z.number().positive(),
    pegs: z.array(pachinkoPegSchema).min(1),
    buckets: z.array(pachinkoBucketSchema).min(1),
    obstacles: z.array(pachinkoObstacleSchema).optional(),
    wallBounciness: z.number().nonnegative().optional(),
  })
  .strict()
  .superRefine((board, ctx) => {
    const bucketIds = new Set<string>()
    board.buckets.forEach((bucket, index) => {
      if (bucketIds.has(bucket.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['buckets', index, 'id'],
          message: `Duplicate bucket id: ${bucket.id}`,
        })
      }
      bucketIds.add(bucket.id)

      if (bucket.kind === 'bonus' && bucket.rewards.length > 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['buckets', index, 'rewards'],
          message: 'Pachinko bonus buckets cannot award direct rewards',
        })
      }

      const halfWidth = bucket.width / 2
      const halfHeight = bucket.height / 2
      if (
        bucket.x - halfWidth < 0 ||
        bucket.x + halfWidth > board.width ||
        bucket.y - halfHeight < 0 ||
        bucket.y + halfHeight > board.height
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['buckets', index],
          message: 'Bucket must fit inside the pachinko board',
        })
      }
    })

    board.pegs.forEach((peg, index) => {
      const radius = peg.radius || 5
      if (
        peg.x - radius < 0 ||
        peg.x + radius > board.width ||
        peg.y - radius < 0 ||
        peg.y + radius > board.height
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['pegs', index],
          message: 'Peg must fit inside the pachinko board',
        })
      }
    })
  })

const pachinkoSettingsSchema = z
  .object({
    board: pachinkoBoardSchema,
    cost: costSchema.optional(),
    ballRadius: z.number().positive().optional(),
    ballBounciness: z.number().nonnegative().optional(),
    gravityScale: z.number().positive().optional(),
    background: z.string().optional(),
    themeColour: z.string().min(1).optional(),
  })
  .strict()

const ufoCatcherAnchorSchema = z
  .object({
    id: z.string().min(1).max(80),
    x: z.number().nonnegative(),
    y: z.number().nonnegative(),
    layer: z.number().int().min(0).max(4).optional(),
  })
  .strict()

const ufoCatcherOwnedItemReplacementSchema = z
  .object({
    itemId: z.string().min(1),
    label: z.string().min(1),
    icon: taskIconSchema,
    rewards: z.array(rewardSchema).length(1),
  })
  .strict()

const ufoCatcherTierSchema = z
  .object({
    id: z.string().min(1).max(80),
    label: z.string().min(1),
    icon: taskIconSchema,
    rarity: z.enum(['common', 'uncommon', 'rare', 'ultra-rare']),
    weight: z.number().positive().max(2000),
    hitRadius: z.number().positive(),
    edgeGripChance: z.number().min(0).max(1),
    centerGripChance: z.number().min(0).max(1),
    allowDuplicates: z.boolean().optional(),
    rewards: z.array(rewardSchema).length(1),
    replacementWhenOwned: ufoCatcherOwnedItemReplacementSchema.optional(),
  })
  .strict()
  .refine((tier) => tier.centerGripChance >= tier.edgeGripChance, {
    message: 'Centre grip chance must be at least the edge grip chance',
  })

const ufoCatcherSettingsSchema = z
  .object({
    board: z
      .object({
        width: z.number().positive(),
        depth: z.number().positive(),
        clawBounds: z
          .object({
            minX: z.number().nonnegative(),
            maxX: z.number().positive(),
            minY: z.number().nonnegative(),
            maxY: z.number().positive(),
          })
          .strict(),
        anchors: z.array(ufoCatcherAnchorSchema).min(5).max(40),
        positionJitter: z
          .object({
            x: z.number().nonnegative(),
            y: z.number().nonnegative(),
          })
          .strict(),
      })
      .strict(),
    cost: costSchema,
    xTravelMs: z.number().int().min(500).max(10000),
    yTravelMs: z.number().int().min(500).max(10000),
    gripCurveExponent: z.number().positive().max(5),
    prizeCount: z.number().int().min(1).max(32),
    tiers: z.array(ufoCatcherTierSchema).min(2),
    timeLimit: z.number().positive().optional(),
    background: z.string().optional(),
    themeColour: z.string().min(1).optional(),
  })
  .strict()
  .superRefine((settings, ctx) => {
    const { width, depth, clawBounds, anchors } = settings.board
    if (
      clawBounds.minX >= clawBounds.maxX ||
      clawBounds.maxX > width ||
      clawBounds.minY >= clawBounds.maxY ||
      clawBounds.maxY > depth
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['board', 'clawBounds'],
        message: 'UFO Catcher claw bounds must fit inside the board',
      })
    }

    const anchorIds = new Set<string>()
    anchors.forEach((anchor, index) => {
      if (anchorIds.has(anchor.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['board', 'anchors', index, 'id'],
          message: `Duplicate UFO Catcher anchor id: ${anchor.id}`,
        })
      }
      anchorIds.add(anchor.id)
      if (
        anchor.x < clawBounds.minX ||
        anchor.x > clawBounds.maxX ||
        anchor.y < clawBounds.minY ||
        anchor.y > clawBounds.maxY
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['board', 'anchors', index],
          message: 'UFO Catcher anchor must fit inside the claw bounds',
        })
      }
    })

    const tierIds = new Set<string>()
    settings.tiers.forEach((tier, index) => {
      if (tierIds.has(tier.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['tiers', index, 'id'],
          message: `Duplicate UFO Catcher tier id: ${tier.id}`,
        })
      }
      tierIds.add(tier.id)

      const reward = tier.rewards[0]
      const isAllowedCurrencyFiller =
        reward?.type === 'currency' &&
        reward.targetId === settings.cost.currencyType &&
        typeof reward.quantity === 'number' &&
        reward.quantity > 0 &&
        reward.quantity < settings.cost.amount

      if (
        !['item', 'icon', 'title'].includes(reward?.type || '') &&
        !isAllowedCurrencyFiller
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['tiers', index, 'rewards'],
          message:
            'UFO Catcher prizes must award items, profile unlocks, or sub-stake stake-currency fillers only',
        })
      }
    })

    const hasRepeatableTier = settings.tiers.some((tier) => tier.allowDuplicates)
    if (
      settings.prizeCount > anchors.length ||
      (!hasRepeatableTier && settings.prizeCount > settings.tiers.length)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['prizeCount'],
        message:
          'UFO Catcher prize count cannot exceed the available tiers or anchors',
      })
    }
  })

const gridPuzzleSettingsSchema = z.union([
  z
    .object({
      variant: z.literal('rock-push'),
      webRouting: webRoutingSchema.optional(),
      tilePaletteId: gridTilePaletteIdSchema.optional(),
      floorVariation: gridFloorRenderConfigSchema.optional(),
      sideWallEdges: sideWallEdgesSchema.optional(),
      grid_size: z.number().int().min(6).max(15).optional(),
      playerStart: rockPushPositionSchema,
      startScreen: z.string().min(1).max(80).optional(),
      boulders: z.array(rockPushPositionSchema).optional(),
      holes: z.array(rockPushPositionSchema).optional(),
      barriers: z.array(rockPushPositionSchema).optional(),
      ice: z.array(rockPushPositionSchema).optional(),
      wallGoalSprite: z.string().optional(),
      winTiles: z.array(rockPushExitSchema).optional(),
      teleporters: z.array(rockPushTeleporterSchema).optional(),
      screens: z.array(rockPushScreenSchema).optional(),
      prizes: z.array(rockPushPrizeSchema).optional(),
      objects: z.array(gridObjectPlacementSchema).optional(),
      timeLimit: z.number().positive().optional(),
      maxMoves: z.number().int().positive().optional(),
      lives: z.number().int().min(1).max(20).optional(),
      orderedBattleWaves: z.boolean().optional(),
      orderedBattleCashOut: z.boolean().optional(),
      winCondition: z.object({
        type: z.literal('activity-successes'),
        count: z.number().int().min(1).max(20),
      }).strict().optional(),
      invisibleMaze: z.boolean().optional(),
      pushablePokemonFormId: z.string().min(1).optional(),
      playerIconId: z.string().optional(),
    })
    .passthrough()
    .superRefine((settings, ctx) => {
      if (settings.webRouting) {
        if (settings.screens?.length || settings.boulders?.length || settings.holes?.length ||
          settings.objects?.length || settings.prizes?.length || settings.winTiles?.length ||
          settings.teleporters?.length || settings.barriers?.length || settings.ice?.length ||
          settings.winCondition || settings.orderedBattleWaves || settings.orderedBattleCashOut) {
          ctx.addIssue({ code: 'custom', path: ['webRouting'], message: 'Web routing cannot mix with conventional rock-push objects or geometry.' })
        }
        if (settings.grid_size !== settings.webRouting.size ||
          settings.playerStart.x !== settings.webRouting.start.x || settings.playerStart.y !== settings.webRouting.start.y) {
          ctx.addIssue({ code: 'custom', path: ['webRouting'], message: 'Grid dimensions and entrance must match web routing.' })
        }
      }
      const rooms = settings.screens?.length ? settings.screens : [settings]
      if (settings.pushablePokemonFormId) {
        if (!getPokemonForm(settings.pushablePokemonFormId)) {
          ctx.addIssue({ code: 'custom', path: ['pushablePokemonFormId'], message: 'Unknown movable Pokémon form' })
        }
        if (rooms.some(room => room.holes?.length) || !rooms.some(room => room.winTiles?.length)) {
          ctx.addIssue({ code: 'custom', path: ['pushablePokemonFormId'], message: 'Movable Pokémon cannot fill holes; provide an exit tile' })
        }
      }
      for (const [index, room] of rooms.entries()) {
        const size = room.grid_size || settings.grid_size || 8
        const paletteId = room.tilePaletteId || settings.tilePaletteId
        const walls = getGridTilePalette(paletteId).walls
        const exits = [...(room.winTiles || []), ...(room.teleporters || [])]
        for (const [exitIndex, exit] of exits.entries()) {
          if (!exit.wallSide) continue
          const isValid = exit.x === (exit.wallSide === 'left' ? 0 : size - 1) && exit.y > 0 && exit.y < size
          const conflicts = exits.some((other, otherIndex) => otherIndex !== exitIndex && other.x === exit.x && other.y === exit.y)
          const blocked = [...(room.barriers || []), ...(room.holes || [])].some((cell) => cell.x === exit.x && cell.y === exit.y)
          const edges = room.sideWallEdges ?? settings.sideWallEdges ?? ['left', 'right']
          if (!isValid || conflicts || blocked || !edges.includes(exit.wallSide) || !walls?.side || walls.frame || !isGridBackWallOnly(paletteId)) {
            ctx.addIssue({
              code: 'custom',
              path: settings.screens?.length ? ['screens', index] : ['winTiles'],
              message: 'Side exits require a unique walkable left/right edge cell below the top row and side wall art',
            })
          }
        }
      }
      const activityObjects = [
        ...(settings.objects || []),
        ...(settings.screens || []).flatMap((screen) => screen.objects || []),
      ].filter((object) => object.interaction)
      if (settings.orderedBattleCashOut && (!settings.orderedBattleWaves || settings.winCondition || !settings.screens?.some((screen) => screen.winTiles?.length))) {
        ctx.addIssue({ code: 'custom', path: ['orderedBattleCashOut'], message: 'Cash-out waves require ordered battles and an exit tile instead of an automatic win' })
      }
      if (settings.orderedBattleWaves) {
        const uniqueBattles = new Set(activityObjects.flatMap(({ interaction }) =>
          interaction?.type === 'battle' && interaction.victory === 'clear' ? [interaction.targetId] : [],
        ))
        // The server independently verifies that every ordered battle was won
        // before accepting a rock-push transcript. A mixed cave adventure may
        // therefore finish by filling the final chasm rather than by the final
        // battle. Do not allow an exit tile to bypass the hole objective.
        const rooms = settings.screens?.length ? settings.screens : [settings]
        const holeFinish = !settings.winCondition &&
          rooms.some(room => (room.holes?.length || 0) > 0) &&
          rooms.every(room => !room.winTiles?.length)
        if (!activityObjects.length || settings.lives !== 1 ||
          uniqueBattles.size !== activityObjects.length ||
          (!settings.orderedBattleCashOut && !holeFinish && settings.winCondition?.count !== activityObjects.length)) {
          ctx.addIssue({
            code: 'custom',
            path: ['orderedBattleWaves'],
            message: 'Ordered battle waves require one life and a distinct battle for every required activity',
          })
        }
      }
      if (!settings.winCondition) return
      const availableActivities = activityObjects.length
      if (settings.winCondition.count > availableActivities) {
        ctx.addIssue({
          code: 'custom',
          path: ['winCondition', 'count'],
          message: 'The activity win condition cannot exceed the number of interactive objects',
        })
      }
    }),
  z
    .object({
      variant: z.literal('voltorb'),
      tilePaletteId: gridTilePaletteIdSchema.optional(),
      floorVariation: gridFloorRenderConfigSchema.optional(),
      gridSize: z
        .object({
          cols: z.number().int().min(5).max(12),
          rows: z.number().int().min(5).max(12),
        })
        .strict(),
      playerStart: voltorbGridPositionSchema,
      exit: voltorbGridPositionSchema,
      walls: z.array(voltorbGridPositionSchema).optional(),
      debris: z.array(voltorbGridPositionSchema).optional(),
      voltorbs: z.array(voltorbGridVoltorbSchema).min(1),
      protectedPokemon: z.array(voltorbGridProtectedPokemonSchema).optional(),
      requiredCleared: z.number().int().nonnegative().optional(),
      timeLimit: z.number().positive().optional(),
      maxMoves: z.number().int().positive().optional(),
      maxDischarges: z.number().int().positive().optional(),
      winRate: z.number().positive().optional(),
      themeColour: z.string().min(1).optional(),
      background: z.string().optional(),
      floorSprite: z.string().optional(),
      boulderSprite: z.string().optional(),
      barrierSprite: z.string().optional(),
      wallGoalSprite: z.string().optional(),
      winTileSprite: z.string().optional(),
      playerSprite: z.string().optional(),
      playerIconId: z.string().optional(),
    })
    .passthrough()
    .superRefine((settings, ctx) => {
      addGridPositionBoundsIssues(
        ctx,
        settings.gridSize,
        [
          { label: 'playerStart', position: settings.playerStart },
          { label: 'exit', position: settings.exit },
          ...(settings.walls || []).map((position, index) => ({
            label: `walls.${index}`,
            position,
          })),
          ...(settings.debris || []).map((position, index) => ({
            label: `debris.${index}`,
            position,
          })),
          ...settings.voltorbs.map((position, index) => ({
            label: `voltorbs.${index}`,
            position,
          })),
          ...(settings.protectedPokemon || []).map((position, index) => ({
            label: `protectedPokemon.${index}`,
            position,
          })),
        ],
        'Grid Puzzle Voltorb position must fit inside the board',
      )

      if (
        typeof settings.requiredCleared === 'number' &&
        settings.requiredCleared > (settings.debris || []).length
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['requiredCleared'],
          message: 'requiredCleared cannot exceed authored debris count',
        })
      }
    }),
  z
    .object({
      variant: z.literal('echo-map'),
      tilePaletteId: gridTilePaletteIdSchema.optional(),
      floorVariation: gridFloorRenderConfigSchema.optional(),
      gridSize: z
        .object({
          cols: z.number().int().min(5).max(12),
          rows: z.number().int().min(5).max(12),
        })
        .strict(),
      playerStart: voltorbGridPositionSchema,
      exit: voltorbGridPositionSchema,
      walls: z.array(voltorbGridPositionSchema),
      holes: z.array(voltorbGridPositionSchema).optional(),
      timeLimit: z.number().positive().optional(),
      maxMoves: z.number().int().positive().optional(),
      revealDurationMs: z.number().int().min(250).max(10000).optional(),
      flashCompanionFormId: z.string().min(1).optional(),
      light: z.boolean().optional(),
      winRate: z.number().positive().optional(),
      themeColour: z.string().min(1).optional(),
      background: z.string().optional(),
      floorSprite: z.string().optional(),
      barrierSprite: z.string().optional(),
      holeSprite: z.string().optional(),
      wallGoalSprite: z.string().optional(),
      winTileSprite: z.string().optional(),
      playerSprite: z.string().optional(),
      playerIconId: z.string().optional(),
    })
    .passthrough()
    .superRefine((settings, ctx) => {
      addGridPositionBoundsIssues(
        ctx,
        settings.gridSize,
        [
          { label: 'playerStart', position: settings.playerStart },
          { label: 'exit', position: settings.exit },
          ...settings.walls.map((position, index) => ({
            label: `walls.${index}`,
            position,
          })),
          ...(settings.holes || []).map((position, index) => ({
            label: `holes.${index}`,
            position,
          })),
        ],
        'Grid Puzzle Echo Map position must fit inside the board',
      )
    }),
])

const endlessScoreIntervalSchema = z.union([
  z.number().positive(),
  z
    .object({
      min: z.number().positive(),
      max: z.number().positive(),
    })
    .strict()
    .refine((range) => range.max >= range.min, {
      message: 'max must be greater than or equal to min',
    }),
])

const endlessSettingsSchema = z
  .object({
    enabled: z.boolean(),
    waveSpeedIncrease: z.number().nonnegative().optional(),
    milestones: z.array(
      z
        .object({
          score: z.number().nonnegative(),
          rewards: z.array(rewardSchema),
        })
        .strict(),
    ),
    repeatingRewards: z
      .array(
        z
          .object({
            everyScore: endlessScoreIntervalSchema,
            random: z.boolean().optional(),
            rewards: z.array(rewardSchema).min(1),
          })
          .strict(),
      )
      .optional(),
  })
  .strict()

const brickBreakerSettingsSchema = z
  .object({
    playfield: z
      .object({
        width: z.number().int().min(280).max(1000),
        height: z.number().int().min(360).max(1200),
      })
      .strict(),
    layout: z
      .array(z.string().min(1).max(24).regex(/^[.123#]+$/))
      .min(1)
      .max(20),
    brickPokemonIds: z.array(z.string().min(1)).min(1).max(20),
    brickGap: z.number().min(0).max(20),
    boardPadding: z.number().min(0).max(100),
    boardTop: z.number().min(0).max(400),
    paddle: z
      .object({
        width: z.number().positive().max(400),
        height: z.number().positive().max(48),
        speed: z.number().positive().max(2000),
      })
      .strict(),
    ball: z
      .object({
        radius: z.number().positive().max(40),
        initialSpeed: z.number().positive().max(2000),
        maxSpeed: z.number().positive().max(3000),
        accelerationPerHit: z.number().nonnegative().max(100),
      })
      .strict(),
    lives: z.number().int().min(1).max(20),
    pointsPerHit: z.number().int().min(1).max(10_000),
    rewardLifetimeMs: z.number().int().min(500).max(60_000).optional(),
    timeLimit: z.number().positive().max(3600).optional(),
    endless: endlessSettingsSchema.optional(),
  })
  .strict()
  .superRefine((settings, ctx) => {
    const width = settings.layout[0]?.length || 0
    settings.layout.forEach((row, index) => {
      if (row.length !== width) {
        ctx.addIssue({
          code: 'custom',
          path: ['layout', index],
          message: 'Brick Breaker layout rows must have equal widths',
        })
      }
    })
    if (!settings.layout.some((row) => /[123]/.test(row))) {
      ctx.addIssue({
        code: 'custom',
        path: ['layout'],
        message: 'Brick Breaker requires at least one destructible brick',
      })
    }
    if (settings.ball.maxSpeed < settings.ball.initialSpeed) {
      ctx.addIssue({
        code: 'custom',
        path: ['ball', 'maxSpeed'],
        message: 'Brick Breaker max speed must be at least initial speed',
      })
    }
    if (settings.paddle.width >= settings.playfield.width) {
      ctx.addIssue({
        code: 'custom',
        path: ['paddle', 'width'],
        message: 'Brick Breaker paddle must fit inside the playfield',
      })
    }
    const boardWidth = settings.playfield.width - settings.boardPadding * 2
    if (boardWidth <= 0 || settings.boardTop >= settings.playfield.height) {
      ctx.addIssue({
        code: 'custom',
        path: ['playfield'],
        message: 'Brick Breaker board must fit inside the playfield',
      })
    }
    const brickWidth =
      (boardWidth - settings.brickGap * Math.max(0, width - 1)) / width
    const boardBottom =
      settings.boardTop +
      settings.layout.length * brickWidth +
      Math.max(0, settings.layout.length - 1) * settings.brickGap
    if (
      !Number.isFinite(brickWidth) ||
      brickWidth < settings.ball.radius * 2 ||
      boardBottom >= settings.playfield.height - 48
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['layout'],
        message:
          'Brick Breaker layout must leave positive ball-sized bricks and paddle clearance',
      })
    }
  })

const snakePositionSchema = z
  .object({
    x: z.number().finite().nonnegative(),
    y: z.number().finite().nonnegative(),
  })
  .strict()

const snakeObstacleSchema = snakePositionSchema
  .extend({ radius: z.number().positive().max(200) })
  .strict()

const snakeSettingsSchema = z
  .object({
    playfield: z
      .object({
        width: z.number().int().min(320).max(2000),
        height: z.number().int().min(320).max(2000),
      })
      .strict(),
    initialLength: z.number().int().min(2).max(50),
    initialPosition: snakePositionSchema,
    initialHeading: z.number().finite().min(-360).lt(360),
    segmentSpacing: z.number().positive().max(200),
    moveSpeed: z.number().positive().max(1000),
    maxSpeed: z.number().positive().max(1500),
    speedUpEvery: z.number().int().positive().max(1000),
    speedUpBy: z.number().nonnegative().max(500),
    turnRate: z.number().positive().max(720),
    headRadius: z.number().positive().max(100),
    boundaryRadius: z.number().positive().max(100),
    bodyRadius: z.number().positive().max(100),
    foodRadius: z.number().positive().max(100),
    rewardRadius: z.number().positive().max(100),
    minimumSpawnDistance: z.number().positive().max(2000),
    foodScore: z.number().int().positive().max(10_000),
    wrapBoundaries: z.boolean().optional(),
    obstacles: z.array(snakeObstacleSchema).max(100).optional(),
    sprites: z
      .object({
        head: z.string().min(1),
        body: z.string().min(1),
        tail: z.string().min(1),
        food: z.string().min(1),
      })
      .strict(),
    rewardLifetimeMs: z.number().int().min(500).max(60_000).optional(),
    winScore: z.number().int().positive().optional(),
    timeLimit: z.number().positive().max(3600).optional(),
    endless: endlessSettingsSchema.omit({ waveSpeedIncrease: true }).optional(),
  })
  .strict()
  .superRefine((settings, ctx) => {
    const { width, height } = settings.playfield
    const headingRadians = (settings.initialHeading * Math.PI) / 180
    const initialSegments = Array.from(
      { length: settings.initialLength },
      (_, index) => ({
        x:
          settings.initialPosition.x -
          Math.cos(headingRadians) * settings.segmentSpacing * index,
        y:
          settings.initialPosition.y -
          Math.sin(headingRadians) * settings.segmentSpacing * index,
      }),
    )
    const initialRadius = Math.max(settings.headRadius, settings.bodyRadius)

    if (settings.boundaryRadius > settings.headRadius) {
      ctx.addIssue({
        code: 'custom',
        path: ['boundaryRadius'],
        message: 'Snake boundary radius cannot exceed its head radius',
      })
    }

    if (
      settings.initialPosition.x >= width ||
      settings.initialPosition.y >= height
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['initialPosition'],
        message: 'Snake initial position must fit inside the playfield',
      })
    }
    if (
      initialSegments.some(
        (segment) =>
          segment.x - initialRadius < 0 ||
          segment.x + initialRadius > width ||
          segment.y - initialRadius < 0 ||
          segment.y + initialRadius > height,
      )
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['initialPosition'],
        message: 'Snake initial body must fit inside the playfield',
      })
    }
    for (const [index, obstacle] of (settings.obstacles || []).entries()) {
      if (
        obstacle.x - obstacle.radius < 0 ||
        obstacle.x + obstacle.radius > width ||
        obstacle.y - obstacle.radius < 0 ||
        obstacle.y + obstacle.radius > height
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['obstacles', index],
          message: 'Snake obstacle must fit inside the playfield',
        })
      }
      if (
        initialSegments.some(
          (segment) =>
            Math.hypot(segment.x - obstacle.x, segment.y - obstacle.y) <=
            initialRadius + obstacle.radius,
        )
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['obstacles', index],
          message: 'Snake obstacles cannot overlap the initial body',
        })
      }
    }
    if (settings.maxSpeed < settings.moveSpeed) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxSpeed'],
        message: 'Snake maximum speed must be at least its initial speed',
      })
    }
    const pickupClearance =
      settings.headRadius + Math.max(settings.foodRadius, settings.rewardRadius)
    if (settings.minimumSpawnDistance < pickupClearance) {
      ctx.addIssue({
        code: 'custom',
        path: ['minimumSpawnDistance'],
        message: 'Snake pickup spawn distance must clear the head',
      })
    }
    const farthestInitialCorner = Math.max(
      Math.hypot(settings.initialPosition.x, settings.initialPosition.y),
      Math.hypot(width - settings.initialPosition.x, settings.initialPosition.y),
      Math.hypot(settings.initialPosition.x, height - settings.initialPosition.y),
      Math.hypot(
        width - settings.initialPosition.x,
        height - settings.initialPosition.y,
      ),
    )
    if (settings.minimumSpawnDistance >= farthestInitialCorner) {
      ctx.addIssue({
        code: 'custom',
        path: ['minimumSpawnDistance'],
        message: 'Snake pickup spawn distance must leave a valid spawn area',
      })
    }
    if (!settings.endless?.enabled && typeof settings.winScore !== 'number') {
      ctx.addIssue({
        code: 'custom',
        path: ['winScore'],
        message: 'Finite Snake games require a win score',
      })
    }
  })

const pinballPoint = z.object({x:z.number().min(0).max(360),y:z.number().min(0).max(640)}).strict()
const pinballFlipper = pinballPoint.extend({length:z.number().min(40).max(75),radius:z.number().min(6).max(12)}).strict()

export const settingsByGameType: Record<string, z.ZodTypeAny> = {
  silhouette: commonKnowledgeSettings,
  identify: commonKnowledgeSettings,
  snap: commonKnowledgeSettings,
  cry: commonKnowledgeSettings,
  compare: commonKnowledgeSettings.extend({
    maxPokemonShown: z.number().int().min(2).max(6).optional(),
    comparisonOperator: z
      .array(
        z.enum([
          'height',
          'weight',
          'hp',
          'attack',
          'defense',
          'specialAttack',
          'specialDefense',
          'speed',
        ]),
      )
      .optional(),
  }),
  'grid-puzzle': gridPuzzleSettingsSchema,
  run: z.object({ speed: z.number().positive() }).passthrough(),
  flap: z
    .object({
      speed: z.number().positive().optional(),
      enemyVariants: z.array(z.object({
        speciesId: z.number().int().positive(),
        sprite: z.union([z.string().min(1), z.object({
          sheetUrl: z.string().min(1),
          renderWidth: z.number().positive(),
          renderHeight: z.number().positive(),
          frameWidth: z.number().int().min(1).max(255),
          frameHeight: z.number().int().positive(),
          frameRate: z.number().positive().optional(),
          frameCount: z.number().int().positive().optional(),
        }).passthrough()]),
      }).strict()).min(1).max(20).optional(),
    })
    .passthrough(),
  surf: z
    .object({
      mode: z.enum(['course', 'catch']).optional(),
      vehicle: z.enum(['lapras', 'boat']).optional(),
      speed: z.number().positive(),
      maxSpeed: z.number().positive().optional(),
      acceleration: z.number().nonnegative().optional(),
      steeringSpeed: z.number().positive(),
      difficulty: z.number().int().min(1).max(10),
      sprite: z.string().min(1),
      spriteFrames: z.array(z.string().min(1)).min(2).max(24).optional(),
      spriteFrameDistance: z.number().positive().optional(),
      playerWidth: z.number().positive().optional(),
      playerHeight: z.number().positive().optional(),
      obstacleFrequency: z.object({
        min: z.number().positive(),
        max: z.number().positive(),
      }).optional(),
      obstacles: z
        .array(
          z
            .object({
              sprite: z.string().min(1),
              width: z.number().positive(),
              height: z.number().positive(),
              weight: z.number().positive().optional(),
              minDifficulty: z.number().int().min(1).max(10).optional(),
              collisionScale: z.number().positive().max(1).optional(),
            })
            .strict(),
        )
        .optional(),
      pokemonPool: z.array(z.object({
        speciesId: z.number().int().positive(),
        formId: z.string().optional(),
        level: z.union([
          z.number().int().min(1).max(100),
          z
            .object({
              min: z.number().int().min(1).max(100),
              max: z.number().int().min(1).max(100),
            })
            .strict()
            .refine((range) => range.max >= range.min),
        ]),
        weight: z.number().positive(),
        rarity: z.string().refine(isPokemonRarityId).optional(),
        rarityChances: z.record(z.string(), z.number().min(0).max(1)).optional(),
        shiny: z.boolean().optional(),
        isShadow: z.boolean().optional(),
        isRadiant: z.boolean().optional(),
        gender: z.enum(['male', 'female', 'genderless']).optional(),
      }).passthrough()).optional(),
      pokemonSpawnFrequency: z.object({
        min: z.number().positive(),
        max: z.number().positive(),
      }).optional(),
      allowAlpha: z.boolean().optional(),
      scene: z
        .object({
          backdrop: z.string().min(1),
          parallax: z
            .object({
              islands: z.string().min(1),
              cloudsFar: z.string().min(1),
              cloudsNear: z.string().min(1),
              horizonY: z.number().min(0.1).max(0.5).optional(),
            })
            .strict()
            .optional(),
        })
        .strict(),
    })
    .passthrough()
    .refine(
      (settings) => settings.mode === 'catch'
        ? Boolean(settings.pokemonPool?.length && settings.pokemonSpawnFrequency && settings.pokemonSpawnFrequency.max >= settings.pokemonSpawnFrequency.min)
        : Boolean(settings.obstacleFrequency && settings.obstacles?.length && settings.obstacleFrequency.max >= settings.obstacleFrequency.min),
      { path: ['obstacleFrequency'], message: 'Surf obstacle frequency max must be at least min.' },
    )
    .refine(
      (settings) => settings.mode !== 'catch' || (settings.obstacles?.length ?? 0) === 0,
      { path: ['obstacles'], message: 'Surf catch mode cannot include obstacles.' },
    )
    .refine(
      (settings) => !settings.maxSpeed || settings.maxSpeed >= settings.speed,
      { path: ['maxSpeed'], message: 'Surf max speed must be at least base speed.' },
    ),
  slots: z
    .object({
      symbols: z.array(z.object({ id: z.string(), icon: taskIconSchema }).passthrough()).min(1),
      paytable: z.array(z.object({ icons: z.array(z.string()), rewards: z.array(rewardSchema) })),
      cost: costSchema,
    })
    .passthrough(),
  pachinko: pachinkoSettingsSchema,
  'coin-pusher': z.object({
    cost: costSchema.extend({ amount: z.number().int().positive().max(1000000) }),
    payout: costSchema.extend({ amount: z.number().int().positive().max(1000000) }),
    coinDenominations: z.object({
      bronze: z.object({ value: z.number().int().positive(), weight: z.number().positive() }).strict(),
      silver: z.object({ value: z.number().int().positive(), weight: z.number().positive() }).strict(),
      gold: z.object({ value: z.number().int().positive(), weight: z.number().positive() }).strict(),
    }).strict(),
    bubbleChance: z.number().min(0).max(1),
    maxBubbles: z.number().int().min(0).max(10),
    prizePool: z.array(z.object({
      id: z.string().min(1),
      label: z.string().min(1),
      rarity: z.enum(['common', 'uncommon', 'rare', 'ultra-rare']),
      weight: z.number().positive(),
      icon: taskIconSchema,
      rewards: z.array(rewardSchema).min(1),
    }).strict()).min(1),
  }).strict(),
  'ufo-catcher': ufoCatcherSettingsSchema,
  'prize-wheel': z
    .object({
      slots: z.array(z.object({ id: z.string(), percentage: z.number().min(0).max(100) }).passthrough()),
      spinTime: z.object({ min: z.number().positive(), max: z.number().positive() }),
      showSlotLabels: z.boolean().optional(),
      cost: costSchema.optional(),
    })
    .passthrough(),
  fishing: z.object({ rods: z.record(z.string(), z.unknown()) }).passthrough(),
  match3: z.object({ gridSize: z.union([z.number(), z.object({ cols: z.number(), rows: z.number() })]) }).passthrough(),
  spelling: commonKnowledgeSettings.extend({
    missingLetters: z.number().int().positive().optional(),
    extraLetters: z.number().int().nonnegative().optional(),
  }),
  'sliding-puzzle': z
    .object({
      gridSize: z.union([z.number(), z.object({ cols: z.number(), rows: z.number() })]).optional(),
      image: z.string().min(1).optional(),
    })
    .passthrough(),
  rhythm: z
    .object({
      icons: z.array(taskIconSchema.passthrough()).min(1),
      speed: z.number().positive(),
      spawnRate: z.object({ min: z.number().positive(), max: z.number().positive() }),
      timeLimit: z.number().positive(),
    })
    .passthrough(),
  'underground-mining': z
    .object({
      complete: z.boolean().optional(),
      awardLoot: z.boolean().optional(),
      gridSize: z.object({
        cols: z.number().int().min(4).max(30),
        rows: z.number().int().min(4).max(20),
      }),
      wallTexture: z.string().min(1).optional(),
      wallTexturePortrait: z.string().min(1).optional(),
      treasureCount: z.object({
        min: z.number().int().min(1).max(20),
        max: z.number().int().min(1).max(20),
      }),
      lootPool: z
        .array(undergroundMiningLootItemSchema.extend({ weight: z.number().positive() }))
        .min(1),
      wallStressLimit: z.number().positive(),
      toolStress: z.object({
        pickaxe: z.number().positive(),
        hammer: z.number().positive(),
      }),
      bedrockChance: z.number().min(0).max(100),
    })
    .strict()
    .superRefine((settings, ctx) => {
      settings.lootPool.forEach((entry, index) => {
        if (
          entry.size.width > settings.gridSize.cols ||
          entry.size.height > settings.gridSize.rows
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['lootPool', index, 'size'],
            message: 'Treasure footprint must fit inside the mining grid',
          })
        }
      })
      if (settings.treasureCount.max < settings.treasureCount.min) {
        ctx.addIssue({
          code: 'custom',
          path: ['treasureCount', 'max'],
          message: 'Maximum treasure count must be at least the minimum',
        })
      }
      const largestFootprint = settings.lootPool.reduce(
        (largest, entry) =>
          Math.max(largest, entry.size.width * entry.size.height),
        0,
      )
      if (
        settings.treasureCount.max > 20 ||
        settings.treasureCount.max * largestFootprint >
          settings.gridSize.cols * settings.gridSize.rows
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['treasureCount', 'max'],
          message: 'Configured treasures cannot fit in the mining grid',
        })
      }
    }),
  'tcg-inspection': z
    .object({
      packSize: z.number().int().min(3).max(10),
      requiredAnswers: z.number().int().positive(),
      studySeconds: z.number().positive().optional(),
      lives: z.number().int().positive().optional(),
      rounds: z.number().int().positive().optional(),
      countdownSeconds: z.number().positive().optional(),
      attentionSeconds: z.number().positive().optional(),
      previewSeconds: z.number().positive().optional(),
      timeLimit: z.number().positive(),
      winScore: z.number().nonnegative().optional(),
      allowedSetIds: z.array(z.string()).optional(),
      allowedRarities: z.array(z.string()).optional(),
      questionTypes: z
        .array(z.enum(['name', 'rarity', 'supertype', 'set', 'number', 'artist', 'pokemonType', 'hp']))
        .min(1)
        .optional(),
    })
    .passthrough(),
  'tcg-battle': z
    .object({
      requiredSeries: z.string().min(1),
      battleMode: z.enum(['pve', 'pvp']).optional(),
      matchmakingModes: z.array(z.enum(['friendly', 'quick'])).min(1).optional(),
      opponentDeckCardIds: z.array(z.string().min(1)).length(15).optional(),
      opponentEnergyType: z.string().min(1).optional(),
      themeColour: z.string().min(1).optional(),
      opponentTrainerIcon: z.string().min(1).optional(),
      cost: z
        .object({ amount: z.number().positive(), currencyType: z.literal('crystals') })
        .strict()
        .optional(),
    })
    .superRefine((settings, context) => {
      if (settings.battleMode === 'pvp') {
        if (settings.cost !== undefined) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['cost'],
            message: 'PVP TCG battles cannot charge an entry fee.',
          })
        }
        if (!settings.matchmakingModes?.length) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['matchmakingModes'],
            message: 'PVP TCG battles require at least one matchmaking mode.',
          })
        }
        if (settings.opponentDeckCardIds) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['opponentDeckCardIds'],
            message: 'PVP TCG battles use the matched player deck.',
          })
        }
      } else if (!settings.opponentDeckCardIds) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['opponentDeckCardIds'],
          message: 'PVE TCG battles require an opponent deck.',
        })
      }
    })
    .passthrough(),
  'field-observation': z
    .object({
      pokemonPool: z
        .array(
          z
            .object({
              speciesId: z.number().int().positive(),
              formId: z.string().min(1).optional(),
              weight: z.number().positive(),
              requirements: z.array(taskConditionSchema).optional(),
            })
            .strict(),
        )
        .min(1),
      levelRange: z
        .object({
          min: z.number().int().min(1).max(100),
          max: z.number().int().min(1).max(100),
        })
        .refine((range) => range.max >= range.min, {
          message: 'max must be greater than or equal to min',
        }),
      timeLimit: z.union([
        z.number().positive(),
        z
          .object({
            min: z.number().positive(),
            max: z.number().positive(),
          })
          .refine((range) => range.max >= range.min, {
            message: 'max must be greater than or equal to min',
          }),
      ]),
      answerTimeLimit: z
        .union([
          z.number().positive(),
          z
            .object({
              min: z.number().positive(),
              max: z.number().positive(),
            })
            .refine((range) => range.max >= range.min, {
              message: 'max must be greater than or equal to min',
            }),
        ])
        .optional(),
      difficulty: z.number().int().min(1).max(10).optional(),
      itemDrops: z.array(fieldObservationItemDropSchema).optional(),
    })
    .passthrough(),
  'diglett-tunnel-tap': z
    .object({
      gridSize: z
        .object({
          cols: z.number().int().min(3).max(8),
          rows: z.number().int().min(3).max(8),
        })
        .strict(),
      targetScore: z.number().int().positive(),
      timeLimit: z.number().positive(),
      spawnIntervalMs: z.number().int().min(250).max(3000),
      visibleMs: z.number().int().min(250).max(5000),
      diglettScore: z.number().int().positive().optional(),
      dugtrioPenalty: z.number().int().positive().optional(),
      hazardPokemonId: z.string().min(1).optional(),
      maxLives: z.number().int().positive().optional(),
      winRate: z.number().positive().optional(),
      themeColour: z.string().min(1).optional(),
      background: z.string().optional(),
      floorSprite: z.string().optional(),
      barrierSprite: z.string().optional(),
      winTileSprite: z.string().optional(),
      playerSprite: z.string().optional(),
    })
    .passthrough(),
  'magnemite-circuit': z
    .object({
      gridSize: z
        .object({
          cols: z.number().int().min(4).max(10),
          rows: z.number().int().min(4).max(10),
        })
        .strict(),
      source: voltorbGridPositionSchema,
      targets: z.array(magnemiteCircuitTargetSchema).min(1),
      tiles: z.array(magnemiteCircuitTileSchema).min(1),
      charge: z.object({
        sources: z.array(magnemiteChargeNodeSchema).min(1).max(10),
        absorbers: z.array(magnemiteChargeNodeSchema).max(20),
        hazards: z.array(magnemiteCircuitTargetSchema).max(20),
      }).strict().optional(),
      timeLimit: z.number().positive().optional(),
      maxRotations: z.number().int().positive().optional(),
      winRate: z.number().positive().optional(),
      themeColour: z.string().min(1).optional(),
      background: z.string().optional(),
    })
    .passthrough()
    .superRefine((settings, ctx) => {
      addGridPositionBoundsIssues(
        ctx,
        settings.gridSize,
        [
          { label: 'source', position: settings.source },
          ...settings.targets.map((position, index) => ({
            label: `targets.${index}`,
            position,
          })),
          ...settings.tiles.map((position, index) => ({
            label: `tiles.${index}`,
            position,
          })),
          ...(settings.charge?.sources.map((position, index) => ({ label: `charge.sources.${index}`, position })) ?? []),
          ...(settings.charge?.absorbers.map((position, index) => ({ label: `charge.absorbers.${index}`, position })) ?? []),
          ...(settings.charge?.hazards.map((position, index) => ({ label: `charge.hazards.${index}`, position })) ?? []),
        ],
        'Magnemite Circuit position must fit inside the board',
      )

      const tileKeys = new Set(settings.tiles.map((tile) => `${tile.x},${tile.y}`))
      if (tileKeys.size !== settings.tiles.length) {
        ctx.addIssue({ code: 'custom', path: ['tiles'], message: 'Circuit tiles must have unique positions' })
      }
      if (!tileKeys.has(`${settings.source.x},${settings.source.y}`)) {
        ctx.addIssue({
          code: 'custom',
          path: ['source'],
          message: 'Magnemite Circuit source must have an authored tile',
        })
      }

      settings.targets.forEach((target, index) => {
        if (!tileKeys.has(`${target.x},${target.y}`)) {
          ctx.addIssue({
            code: 'custom',
            path: ['targets', index],
            message: 'Magnemite Circuit target must have an authored tile',
          })
        }
      })
      if (settings.charge) {
        const { sources, absorbers, hazards } = settings.charge
        const positionId = (p: { x: number; y: number }) => `${p.x},${p.y}`
        const nodes = [...sources, ...settings.targets, ...absorbers, ...hazards]
        const ids = nodes.map(positionId)
        if (!sources.some((source) => positionId(source) === positionId(settings.source))) {
          ctx.addIssue({ code: 'custom', path: ['charge', 'sources'], message: 'Charge sources must include the primary source' })
        }
        if (new Set(ids).size !== ids.length || ids.some((id) => !tileKeys.has(id))) {
          ctx.addIssue({ code: 'custom', path: ['charge'], message: 'Charge devices must occupy distinct authored tiles' })
        }
        if (settings.targets.some((target) => target.charge === undefined)) {
          ctx.addIssue({ code: 'custom', path: ['targets'], message: 'Charge-balanced targets require a charge demand' })
        }
        if (hazards.some((hazard) => hazard.charge !== undefined)) {
          ctx.addIssue({ code: 'custom', path: ['charge', 'hazards'], message: 'Hazards cannot also consume charge' })
        }
        const surplus = sources.reduce((sum, node) => sum + node.charge, 0) -
          settings.targets.reduce((sum, node) => sum + (node.charge ?? 0), 0)
        // Because absorbers may stay disconnected, only a subset must match the surplus.
        const possible = new Set([0])
        for (const absorber of absorbers) for (const amount of [...possible]) possible.add(amount + absorber.charge)
        if (!possible.has(surplus)) {
          ctx.addIssue({ code: 'custom', path: ['charge'], message: 'Total supply and target demand cannot be balanced by the authored absorbers' })
        }
        const initial = evaluateCircuit(settings)
        if (initial.hazardKey || initial.solved) {
          ctx.addIssue({ code: 'custom', path: ['tiles'], message: 'Charge circuit must start unsolved without an energised hazard' })
        }
      }
    }),
  'art-academy': z
    .object({
      formId: z.string().min(1).max(80),
      timeLimit: z.number().positive(),
      successThreshold: z.number().int().min(30).max(100),
      paletteSize: z.number().int().min(2).max(16).optional(),
    })
    .strict(),
  'rock-smash': z.object({}).strict(),
  'procedure-order': z
    .object({
      cards: z
        .array(
          z
            .object({
              id: z.string().regex(/^[a-z0-9-]+$/),
              label: z.string().min(1).max(80),
              description: z.string().min(1).max(180).optional(),
              icon: taskIconSchema.optional(),
            })
            .strict(),
        )
        .min(3)
        .max(12),
      timeLimit: z.number().int().min(30).max(300),
      maxSubmissions: z.number().int().min(1).max(5),
      themeColour: z.string().min(1).optional(),
      background: z.string().min(1).optional(),
    })
    .strict()
    .superRefine((settings, context) => {
      const ids = settings.cards.map((card) => card.id)
      if (new Set(ids).size !== ids.length) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['cards'],
          message: 'Procedure Order card IDs must be unique.',
        })
      }
    }),
  'battle-bets': z
    .object({
      fixedOdds: z.number().min(1).max(10),
      minimumBaseStatTotal: z.number().int().min(100).max(700),
      maximumSpeciesId: z.number().int().min(6).max(1025),
      matchmakingSimulationBudget: z.number().int().min(12).max(64),
      houseEdge: z.number().min(0).max(0.25).optional(),
      simulationCount: z.number().int().min(1).max(500).optional(),
      minimumWinChance: z.number().min(0.01).max(0.5).optional(),
      maximumWinChance: z.number().min(0.5).max(0.99).optional(),
    })
    .strict()
    .refine((settings) => (settings.minimumWinChance ?? 0.25) < (settings.maximumWinChance ?? 0.75)),
  'brick-breaker': brickBreakerSettingsSchema,
  'auto-chess': z.object({autoChess:z.object({ruleset:z.enum(['classic','academy','endless']),tutorial:z.boolean(),rounds:z.number().int().min(1).max(30).optional(),startingCoins:z.number().int().min(4).max(30).optional(),startingLives:z.number().int().min(1).max(5).optional(),initialCapacity:z.number().int().min(1).max(6).optional(),maxCapacity:z.number().int().min(1).max(6).optional(),difficulty:z.number().min(0.5).max(2).optional(),progression:z.enum(['merge','items']).optional(),roster:z.discriminatedUnion('mode',[z.object({mode:z.literal('all'),recruitment:z.literal('unevolved').optional()}).strict(),z.object({mode:z.literal('random'),size:z.number().int().min(12).max(60).optional(),recruitment:z.literal('unevolved').optional()}).strict(),z.object({mode:z.literal('fixed'),familyIds:z.array(z.string()).min(1).max(60),recruitment:z.literal('unevolved').optional()}).strict()]).optional()}).strict().refine(v=>(v.initialCapacity??3)<=(v.maxCapacity??6), 'Initial capacity cannot exceed maximum capacity').refine(v=>validChessRoster(v.roster)&&(v.ruleset!=='classic'||(v.roster===undefined&&v.progression===undefined))&&(v.progression!=='items'||!!v.roster)&&(v.roster?.mode!=='all'||v.progression==='items'),'Invalid Auto Chess recruitment roster')}).strict(),
  'ring-battle': z.object({
    timeLimit:z.number().int().min(10).max(300),
    ringBattle:z.object({
      rosterSelection:z.object({count:z.number().int().min(1).max(4),consume:z.boolean(),figures:z.boolean().optional()}).strict().optional(),
      arenaShape:z.enum(["circle","square","star"]).optional(),
      player:z.array(gridPokemonAppearanceSchema.extend({spawn:z.object({x:z.number(),y:z.number()}).strict().optional(),stars:z.union([z.literal(1),z.literal(2),z.literal(3),z.literal(4),z.literal(5)]).optional()}).strict()).min(1).max(4),
      opponent:z.array(gridPokemonAppearanceSchema.extend({spawn:z.object({x:z.number(),y:z.number()}).strict().optional(),stars:z.union([z.literal(1),z.literal(2),z.literal(3),z.literal(4),z.literal(5)]).optional()}).strict()).min(1).max(4),
      arenaRadius:z.number().min(100).max(152),
      friction:z.number().min(100).max(250),
      launchSpeed:z.number().min(180).max(300),
      typeInfluence:z.number().min(0).max(.5),
      cpuDifficulty:z.union([z.literal(1),z.literal(2),z.literal(3)]),
      maxTurns:z.number().int().min(5).max(40),
      shrinkAfter:z.number().int().min(1).max(39),
      shrinkPerTurn:z.number().min(0).max(15),
      minimumRadius:z.number().min(45).max(152),
      surface:z.enum(['stone','grass','wood']),
    }).strict(),
  }).strict().refine(s=>validateRingSettings(s.ringBattle),'Invalid ring battle roster, spawn positions or rules'),
  pinball: z.object({
    timeLimit: z.number().int().min(10).max(300),
    scoreRewards: verifiedScoreRewardsSchema.optional(),
    pinball: z.object({
      name: z.string().min(1).max(48), subtitle: z.string().max(80),
      palette:z.object({felt:z.string().regex(/^#[a-f0-9]{6}$/i),inlay:z.string().regex(/^#[a-f0-9]{6}$/i),trim:z.string().regex(/^#[a-f0-9]{6}$/i),highlight:z.string().regex(/^#[a-f0-9]{6}$/i)}).strict(),
      rails:z.array(z.object({a:pinballPoint,b:pinballPoint,radius:z.number().min(2).max(12),kind:z.enum(['wall','sling','post'])}).strict()).min(4).max(40),
      bumpers:z.array(pinballPoint.extend({id:z.string().min(1),radius:z.number().min(15).max(40),formId:z.string().refine(id=>Boolean(getPokemonForm(id))),points:z.number().int().positive().max(10000),color:z.string().regex(/^#[a-f0-9]{6}$/i)}).strict()).min(1).max(8),
      targets:z.array(pinballPoint.extend({id:z.string().min(1),radius:z.number().min(7).max(16),points:z.number().int().positive().max(10000)}).strict()).min(1).max(6),
      lanes:z.array(pinballPoint.extend({id:z.string().min(1),radius:z.number().min(10).max(24),points:z.number().int().positive().max(10000)}).strict()).min(1).max(6),
      ramps:z.array(z.object({id:z.string().min(1),label:z.string().min(1).max(30),points:z.number().int().positive().max(10000),path:z.array(pinballPoint).min(2).max(12),entranceRadius:z.number().min(12).max(30),minSpeed:z.number().min(100).max(500)}).strict()).min(1).max(4),
      flippers:z.object({left:pinballFlipper,right:pinballFlipper}).strict(),
      shooterPath:z.array(pinballPoint).min(2).max(12),
      capturePool:z.array(z.string().refine(id=>Boolean(getPokemonForm(id)))).min(1).max(24),
      evolutionPool:z.array(z.object({base:z.string().refine(id=>Boolean(getPokemonForm(id))),evolved:z.string().refine(id=>Boolean(getPokemonForm(id)))}).strict()).max(24),
      balls:z.number().int().min(1).max(5),ballSaveSeconds:z.number().int().min(0).max(15),
      gravity:z.number().min(300).max(900),bounceScale:z.number().min(0.65).max(1).optional(),rampLocks:z.number().int().min(1).max(5),multiballSaveSeconds:z.number().int().min(0).max(12),
      catchBonus:z.number().int().positive().max(100000),evolutionBonus:z.number().int().positive().max(100000),jackpot:z.number().int().positive().max(100000),
      targetScore:z.number().int().positive().max(100000000).optional(),
      bubbles:z.object({
        slots:z.array(pinballPoint).min(1).max(12),
        rewards:z.array(z.object({
          id:z.string().min(1).max(64),
          score:z.number().int().positive().max(100000000),
          dropRule:z.enum(['target','every']),
          dropChance:z.number().min(0).max(100),
          timeLimit:z.number().min(0.5).max(60),
          iconItemId:z.string().refine(id=>Boolean(getItemById(id)),'Unknown bubble item sprite'),
          reward:rewardSchema.refine(r=>r.type!=='item'||Boolean(r.targetId&&getItemById(String(r.targetId))),'Unknown bubble item reward'),
        }).strict()).min(1).max(12),
      }).strict().optional(),
    }).strict(),
  }).strict().refine(s=>validatePinballSettings(s.pinball,s.timeLimit),'Invalid pinball playfield or rules'),

  survival: z.object({
    timeLimit: z.number().int().min(10).max(1800),
    scoreRewards: verifiedScoreRewardsSchema.optional(),
    survival: z.object({
      tilePaletteId: gridTilePaletteIdSchema,
      cols: z.number().int().min(7).max(15),
      rows: z.number().int().min(7).max(18),
      useCompanion: z.boolean(),
      fallbackFormId: z.string().min(1),
      fallbackAppearance: gridPokemonAppearanceSchema.omit({ formId: true }).optional(),
      requireBossDefeat: z.boolean(),
      startingEnergy: z.number().int().min(0).max(40),
      maxLevel: z.number().int().min(1).max(100),
      energyPerLevel: z.number().int().min(1).max(100),
      energyLevelGrowth: z.number().int().min(0).max(50),
      energyLevelAcceleration: z.number().int().min(0).max(10).optional(),
      maxEnemies: z.number().int().min(5).max(80),
      endless: z.object({
        waveSeconds:z.number().int().min(10).max(120),
        bossEveryWaves:z.number().int().min(1).max(10),
        hpGrowthPercent:z.number().int().min(0).max(200),
        damageGrowthPercent:z.number().int().min(0).max(100),
        speedGrowth:z.number().int().min(0).max(10),
        energyGrowth:z.number().int().min(0).max(10),
        densityEveryWaves:z.number().int().min(1).max(10),
        maxSpawnBatch:z.number().int().min(1).max(5),
      }).strict().optional(),
      evolutionLevels: z.object({branch:z.number().int().min(2).max(99),mastery:z.number().int().min(3).max(100)}).strict().optional(),
      v3: z.object({
        bossPool:z.array(z.enum(SURVIVAL_V4_BOSS_IDS)).min(1).max(50).optional(),
        startingRerolls:z.number().int().min(0).max(5).optional(),
        rerollEveryLevels:z.number().int().min(3).max(20).optional(),
        waveDirector:z.boolean().optional(),
      }).strict().optional(),
      v4: z.object({
        obstacles: z.array(z.object({x:z.number().int().min(1).max(13),y:z.number().int().min(1).max(16)}).strict()).max(32).optional(),
        playerSpawn: z.object({x:z.number().int().min(0).max(14),y:z.number().int().min(0).max(17)}).strict().optional(),
        objective: z.discriminatedUnion('kind',[
          z.object({kind:z.literal('hunt'),bossId:z.enum(SURVIVAL_V4_BOSS_IDS)}).strict(),
          z.object({kind:z.literal('containment'),rifts:z.array(z.object({x:z.number().int().min(0).max(14),y:z.number().int().min(0).max(17)}).strict()).min(1).max(6),chargeTicks:z.number().int().min(10).max(150),radius:z.number().int().min(45).max(120).optional()}).strict(),
          z.object({kind:z.literal('defend'),x:z.number().int().min(0).max(14),y:z.number().int().min(0).max(17),hp:z.number().int().min(10).max(2000),targetPercent:z.number().int().min(0).max(100).optional(),label:z.string().min(1).max(30).optional(),appearance:gridPokemonAppearanceSchema.optional()}).strict(),
        ]).optional(),
        auxiliarySlots:z.number().int().min(0).max(4).optional(),
      }).strict().optional(),
      arenaEvents: z.array(z.discriminatedUnion('kind',[
        z.object({kind:z.literal('berry'),start:z.number().int().min(0).max(299),durationTicks:z.number().int().min(10).max(300),heal:z.number().int().min(1).max(100),count:z.number().int().min(1).max(4).optional()}).strict(),
        z.object({kind:z.literal('cache'),start:z.number().int().min(0).max(299),durationTicks:z.number().int().min(10).max(300),energy:z.number().int().min(1).max(100),
          guard:gridPokemonAppearanceSchema.extend({count:z.number().int().min(1).max(8),hp:z.number().int().min(1).max(500),speed:z.number().int().min(1).max(60),damage:z.number().int().min(1).max(100)}).strict()}).strict(),
        z.object({kind:z.literal('hazard'),start:z.number().int().min(0).max(299),warningTicks:z.number().int().min(5).max(40),radius:z.number().int().min(30).max(250),damage:z.number().int().min(1).max(100),type:z.enum(['rock','ground','fire','electric','ice'])}).strict(),
        z.object({kind:z.literal('weather'),start:z.number().int().min(0).max(299),durationTicks:z.number().int().min(20).max(180),intervalTicks:z.number().int().min(12).max(60),warningTicks:z.number().int().min(8).max(30),radius:z.number().int().min(30).max(160),damage:z.number().int().min(1).max(100),type:z.enum(['rock','fire','electric','ice']),label:z.string().min(1).max(30)}).strict(),
        z.object({kind:z.literal('bonus'),start:z.number().int().min(0).max(299),durationTicks:z.number().int().min(30).max(180),chance:z.number().int().min(1).max(100).optional(),pokemon:gridPokemonAppearanceSchema.extend({hp:z.number().int().min(1).max(500),speed:z.number().int().min(1).max(60),energy:z.number().int().min(1).max(30)}).strict()}).strict(),
      ])).max(24).optional(),
      enemyGroups: z.array(gridPokemonAppearanceSchema.extend({
        start: z.number().int().min(0).max(299),
        count: z.number().int().min(1).max(100), gapTicks: z.number().int().min(1).max(100),
        hp: z.number().int().min(1).max(2000), speed: z.number().int().min(1).max(60),
        damage: z.number().int().min(1).max(100), energy: z.number().int().min(0).max(30),
        behavior: z.enum(['chase','charge','ranged','roll','phase','explode','support','flee']), boss: z.boolean().optional(),
        bossPattern: z.enum(['rockfall','shockwave']).optional(),
        bossId: z.enum(SURVIVAL_V4_BOSS_IDS).optional(),
        heal: z.number().int().min(0).max(100).optional(),
      }).strict()).min(1).max(30),
    }).strict(),
  }).strict().refine(s=>validateSurvivalSettings(s.survival as import('./survival/types').SurvivalSettings,s.timeLimit),'Invalid survival species, spawn schedule or boss objective'),
  'maze-chase': z.object({
    timeLimit:z.number().int().min(5).max(1800),
    scoreRewards:verifiedScoreRewardsSchema.optional(),
    mazeChase:z.object({
      map:z.array(z.string().min(5).max(15)).min(5).max(15),
      tilePaletteId:gridTilePaletteIdSchema,
      playerSpawn:z.object({x:z.number().int().nonnegative(),y:z.number().int().nonnegative()}).strict(),
      initialDirection:z.enum(['up','down','left','right']),
      playerMoveTicks:z.number().int().min(2).max(12),
      lives:z.number().int().min(1).max(5),
      collision:z.enum(['life','instant']),
      collectibles:z.array(z.object({x:z.number().int().nonnegative(),y:z.number().int().nonnegative(),sprite:z.string().startsWith('/')}).strict()).max(120),
      collectiblePokemon: gridPokemonAppearanceSchema.optional(),
      powerUps:z.array(z.object({x:z.number().int().nonnegative(),y:z.number().int().nonnegative(),sprite:z.string().startsWith('/'),effect:z.enum(['repel','freeze','speed']),durationTicks:z.number().int().min(5).max(150)}).strict()).max(16),
      tunnels:z.array(z.object({a:z.object({x:z.number().int().nonnegative(),y:z.number().int().nonnegative()}).strict(),b:z.object({x:z.number().int().nonnegative(),y:z.number().int().nonnegative()}).strict()}).strict()).max(4).optional(),
      enemies:z.array(gridPokemonAppearanceSchema.extend({spawn:z.object({x:z.number().int().nonnegative(),y:z.number().int().nonnegative()}).strict(),moveTicks:z.number().int().min(3).max(20),behavior:z.enum(['chase','ambush','patrol','wander']),patrol:z.array(z.object({x:z.number().int().nonnegative(),y:z.number().int().nonnegative()}).strict()).max(32).optional(),spriteId:z.string().min(1).optional()}).strict()).max(8),
      objective:z.enum(['collect','exit','survive','endless']),
      endless:z.object({respawnTicks:z.number().int().min(1).max(150),targetScore:z.number().int().min(1).max(10000).optional(),spawnSprites:z.array(z.string().startsWith('/')).min(1).max(24).optional()}).strict().optional(),
      requiredCollectibles:z.number().int().nonnegative().max(120),
      exit:z.object({x:z.number().int().nonnegative(),y:z.number().int().nonnegative()}).strict().optional(),
      hudSprite:z.string().startsWith('/'),
    }).strict().refine(s=>validateMazeSettings(s),'Invalid maze geometry, spawn or objective'),
  }).strict().superRefine((settings, ctx) => {
    if (settings.mazeChase.objective !== 'endless' && settings.timeLimit > 180) {
      ctx.addIssue({code:'custom',path:['timeLimit'],message:'Finite maze modes allow up to 180 seconds'})
    }
    const target = settings.mazeChase.endless?.targetScore
    if (target !== undefined && target > Math.floor(settings.timeLimit * 10 / Math.max(2, settings.mazeChase.playerMoveTicks - 1))) {
      ctx.addIssue({code:'custom',path:['mazeChase','endless','targetScore'],message:'Target exceeds the maximum possible score'})
    }
  }),
  'tower-defence': z.object({
    timeLimit:z.literal(7200),
    towerDefence:z.object({
      gridSize:z.number().int().min(6).max(12),tilePaletteId:gridTilePaletteIdSchema,
      goal:z.object({label:z.string().min(1).max(60),sprite:z.string().startsWith('/'),overlaySprite:z.string().startsWith('/').optional()}).strict(),
      pathColor:z.string().regex(/^#[a-f0-9]{6}$/i).optional(),
      path:z.array(z.object({x:z.number().int().nonnegative(),y:z.number().int().nonnegative()}).strict()).min(2).max(144),
      blockers:z.array(z.object({x:z.number().int().nonnegative(),y:z.number().int().nonnegative()}).strict()).max(144),
      rosterSize:z.number().int().min(1).max(6),startingEnergy:z.number().int().min(25).max(300),
      lives:z.number().int().min(1).max(10),maxUpgradeLevel:z.number().int().min(1).max(5),
      waves:z.array(z.object({clearEnergy:z.number().int().nonnegative().max(150),groups:z.array(z.object({
        formId:z.string().min(1),count:z.number().int().min(1).max(70),hp:z.number().int().min(1).max(2000),
        speed:z.number().int().min(1).max(100),gapTicks:z.number().int().min(1).max(60),energy:z.number().int().min(0).max(30),boss:z.boolean().optional(),
      }).strict()).min(1).max(8)}).strict()).min(1).max(10),
      loanedFormIds:z.array(z.string().min(1)).min(1).max(6).optional(),
    }).strict().refine(s=>validateDefenceSettings(s as import('./tower-defence/types').TowerDefenceSettings),'Invalid tower defence path, roster or waves'),
  }).strict(),
  snake: snakeSettingsSchema,
}

export const gameItemSchema = baseGameSchema
  .extend({
    settings: z.record(z.string(), z.unknown()),
  })
  .superRefine((game, ctx) => {
    for(const [index,reward] of game.rewards.entries())
      if(reward.type==='active_companion_ev'&&!isPokemonEvStat(reward.targetId))ctx.addIssue({code:'custom',path:['rewards',index,'targetId'],message:'Use a valid companion EV stat'})
    const settingsSchema = settingsByGameType[game.gameType]
    if (!settingsSchema) {
      ctx.addIssue({
        code: 'custom',
        path: ['gameType'],
        message: `Unsupported game type: ${game.gameType}`,
      })
      return
    }

    const parsed = settingsSchema.safeParse(game.settings)
    if(game.gameType==='tower-defence' && parsed.success){
      const settings=game.settings.towerDefence as import('./tower-defence/types').TowerDefenceSettings
      const consumes=game.criteria?.filter(c=>c.consume)||[]
      if(settings.loanedFormIds?consumes.length!==0:consumes.length!==1||consumes[0]?.type!=='pokemon_owned'||consumes[0]?.count!==settings.rosterSize||!!consumes[0]?.pokemonCriteria||!!consumes[0]?.targetId){
        ctx.addIssue({code:'custom',path:['criteria'],message:'Defence entry must consume exactly its roster size of unrestricted reserve Pokémon, or use a loaned roster.'})
      }
    }
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({ ...issue, path: ['settings', ...issue.path] })
      }
    }
  })

export function validateGameItem(game: unknown) {
  return gameItemSchema.safeParse(game)
}
