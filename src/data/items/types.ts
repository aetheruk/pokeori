import { NatureName } from '../natures'
import type { BattleAiUseConfig } from '../battle-ai'

export type ItemSkillId = 'catching' | 'battling' | 'researching' | 'artisan'
export type ItemSkillRequirements = Partial<Record<ItemSkillId, number>>

export type PokemonStatType =
  | 'hp'
  | 'attack'
  | 'defense'
  | 'specialAttack'
  | 'specialDefense'
  | 'speed'
export type BattleStatType = Exclude<PokemonStatType, 'hp'>
export type PokemonTypeName =
  | 'normal'
  | 'fire'
  | 'water'
  | 'electric'
  | 'grass'
  | 'ice'
  | 'fighting'
  | 'poison'
  | 'ground'
  | 'flying'
  | 'psychic'
  | 'bug'
  | 'rock'
  | 'ghost'
  | 'dragon'
  | 'dark'
  | 'steel'
  | 'fairy'

/** Classic contest/curry flavours (Generation IV/VIII) and Z-A's separate
 * donut flavours. Fresh is not interchangeable with Dry. */
export type BerryFlavorProfile = Record<'spicy' | 'dry' | 'sweet' | 'bitter' | 'sour', number>
export type BerryZaFlavorProfile = Record<'spicy' | 'fresh' | 'sweet' | 'bitter' | 'sour', number>

export interface BattleEffect {
  type:
    | 'heal'
    | 'restore-move-uses'
    | 'revive'
    | 'buff'
    | 'tera'
    | 'reveal-stance'
    | 'z-move'
    | 'damage-block'
    | 'berry-resist'
    | 'berry-reactive'
    | 'berry-random-stat'
    | 'berry-next-accuracy'
    | 'berry-move-use'
    | 'damage-dealt-heal'
    | 'type-immunity-until-hit'
    | 'ev-training'
    | 'held-stat-multiplier'
    | 'type-damage-boost'
    | 'stance-damage-multiplier'
    | 'attack-status-chance'
    | 'crit-chance-multiplier'
    | 'reward-multiplier'
    | 'pokemon-research-xp-bonus'
    | 'item-charge'
  // Reactive berries use Pokeori's actual Power (Attack) and Tech
  // (Sp. Atk) damage stances rather than inventing physical/special categories.
  berryHitStance?: 'power' | 'tech'
  berryHitSuperEffective?: boolean
  berryCounterDamagePercent?: number
  berryAccuracyMultiplier?: number
  restoreMoveUses?: number | 'full'
  restoreMoveUsesTeam?: boolean
  bitterMedicine?: boolean
  healAmount?: number // For potions - flat HP restore
  healPercent?: number // Percentage of the holder's max HP restored by a held effect
  damageHealFraction?: number // Share of direct HP damage restored to the holder
  reviveHpPercent?: number // For Revive-style items used on a fainted Pokemon
  healFull?: boolean // For Max Potion - restore to full
  buffStat?: BattleStatType | 'crit' // Which stat to buff
  buffStages?: number // How many stages (+1 typically)
  teraType?: PokemonTypeName // Legacy Tera battle effect payload
  skipsTurn?: boolean // Whether using this item skips the player's attack (default: true)
  zMoveStance?: 'power' | 'speed' | 'tech' // Legacy stance-specific Z-Move item data
  clearStatus?: string | string[] | 'all' // Status ID to clear, array of IDs, or 'all'
  blockAmount?: number // For held items that prevent a fixed amount of incoming damage
  hitsToBreak?: number // Positive direct hits needed to break a type-immunity held item
  trainingStat?: PokemonStatType // For held training bands
  statPenaltyPercent?: number // Battle stat reduction while held
  evAmount?: number // EVs granted on battle success
  pokemonType?: PokemonTypeName // Holder type required for held offensive effects
  attackType?: PokemonTypeName // Attack type required for held offensive effects
  damageMultiplier?: number // Damage multiplier for held offensive effects
  otherTypeDamageMultiplier?: number // Damage multiplier for attacks of other types
  changesHolderType?: boolean // Change the holder's base battle type to pokemonType
  eligibleStances?: ('power' | 'tech' | 'speed')[] // Restricts held damage effects to these stances
  statusId?: string // Status applied by held offensive effects
  statusChance?: number // Percent chance for held offensive status effects
  critChanceMultiplier?: number // Multiplies critical-hit chance for eligible held-item users
  critStageBonus?: number // Adds critical-hit stages for eligible held-item users
  eligibleSpeciesIds?: number[] // Restricts a held effect to these species
  heldStat?: PokemonStatType // Battle stat multiplied by a permanent held effect
  statMultiplier?: number // Multiplier applied to heldStat
  inactiveWhenTransformed?: boolean // Suppresses the effect after the holder transforms
  rewardType?: 'wild-battle-candy' // Reward category affected by a held multiplier
  rewardMultiplier?: number // Multiplier applied to the configured reward category
  rewardBonus?: number // Flat Pokémon research XP added on eligible battle wins
  rewardChance?: number // Chance for a configured reward multiplier to activate
  chargeOn?: 'hit-by-type' | 'damage-during-time' // How a held charge item gains charge
  chargeAmount?: number // Percent charge gained per matching trigger
  maxCharge?: number // Percent charge required for the outcome
  rewardItemId?: string // Item granted when max charge is reached
  rewardWindows?: {
    startHour: number
    endHour: number
    rewardItemId: string
  }[] // Optional time windows that override the default max-charge reward
  chargeActiveWindow?: {
    startHour: number
    endHour: number
  } // Optional local time window when damage can add charge
  consumeHeldItem?: boolean // Whether max charge removes the held item
}

export type HeldItemTrigger =
  | {
      type: 'hp-at-or-below'
      thresholdPercent: number
    }
  | {
      type: 'status'
      status: string | string[] | 'all'
    }
  | { type: 'move-uses-depleted' }
  | {
      type: 'permanent'
    }

export interface HeldItemConfig {
  trigger: HeldItemTrigger
  consumeOnUse: boolean
  consumeChance?: number
  consumeTrigger?: 'activation' | 'battle-win' | 'battle-end' | 'attack'
  confuseIfNatureDislikes?: keyof BerryFlavorProfile
  effect: BattleEffect
}

export interface Item {
  id: string
  name: string
  description: string
  category:
    | 'ball'
    | 'potion'
    | 'key'
    | 'evolution'
    | 'vitamin'
    | 'candy'
    | 'battle'
    | 'badge'
    | 'Binder'
    | 'valuable'
    | 'tm'
    | 'scratch-card'
    | 'berry'
    | 'ability-patch'
    | 'booster-pack'
    | 'books'
    | 'misc'
  rumbleFigure?: {formId:string;stars:1|2|3|4|5}
  berryPower?: number
  /** null means no published classic profile (Hopo and Hyperspace berries). */
  berryFlavor?: BerryFlavorProfile | null
  berryZaFlavor?: BerryZaFlavorProfile
  berryIngredientOnly?: boolean
  spriteId?: string
  hueRotate?: number
  spriteFilter?: string
  unique?: boolean
  /** Item can be collected, but use is disabled until a future release. */
  useLockedReason?: string
  skillRequirements?: ItemSkillRequirements
  moveId?: string // Link to a MoveConfig id for TMs
  scratchCardId?: string // Link to a ScratchCardConfig id
  effects?: {
    /** Independently rolled rewards granted when this inventory container is opened. */
    openRewards?: import('../types').Reward[]
    teachAbility?: string // ID of ability to teach
    usableByForms?: string[] // Only usable on these Form IDs
    usableByTypes?: PokemonTypeName[] // Only usable on Pokemon with one of these types
    increaseEv?: {
      stat: 'hp' | 'attack' | 'defense' | 'specialAttack' | 'specialDefense' | 'speed'
      amount: number
    }
    decreaseEv?: {
      stat: 'hp' | 'attack' | 'defense' | 'specialAttack' | 'specialDefense' | 'speed'
      amount: number
    }
    increaseLevel?: number
    setLevel?: number
    grantPokemonExperience?: number
    maxLevel?: number // Item can only be used if pokemon level is less than or equal to this (actually, usually it's "less than", but let's define it as "up to this level")
    minLevel?: number
    changeNature?: NatureName
    /** Bonus nature roll when starting a standard catch encounter. */
    encounterNature?: NatureName
    changeForm?: {
      transitions: {
        fromFormId: string
        toFormId: string
      }[]
      label?: string
    }
    fusePokemon?: {
      baseFormId: string
      fusions: {
        partnerFormId: string
        fusedFormId: string
        label?: string
      }[]
      label?: string
    }
    setTeraType?: PokemonTypeName
    maximizeIv?: boolean // Sets all IVs to 31
    maximizeOneIv?: boolean // Sets one chosen IV to 31
    increaseFriendship?: number // Increases friendship by this amount
    encounterSecondChanceModifier?: number // Adds percentage points to capture second-chance rolls
    grantSkillXp?: {
      // Grants experience in a specific skill
      skill: 'catching' | 'battling' | 'researching' | 'artisan'
      amount: number
    }
    startBattle?: {
      id: string
      minLevel?: number
    }
    startEncounter?: {
      id: string
      minLevel?: number
    }
    startMinigame?: {
      id: string
      minLevel?: number
    }
    startResearch?: {
      id: string
      minLevel?: number
    }
    unlockResearchTmsThroughLevel?: 3 | 4 | 5
    grantPokemonResearchXp?: {
      formId?: string
      amount: number | { min: number; max: number }
      minSkillLevel?: number
    }
    grantRandomPokemonMaterials?: {
      min: number
      max: number
    }
    grantRandomGems?: {
      min: number
      max: number
    }
    grantRandomDyeNuts?: {
      min: number
      max: number
    }
    grantRandomPoolItems?: {
      min: number
      max: number
      itemIds: readonly string[]
    }
  }
  battleEffect?: BattleEffect // New: for battle-usable items
  enemyBattleUse?: BattleAiUseConfig
  heldConfig?: HeldItemConfig
  sellValue?: number
  sellCurrency?: string // defaults to 'pokedollars' if undefined
  consume?: boolean // if false, the item is not consumed when used
  boosterPack?: {
    setId: string
    cardsPerPack: number
  }
}

export const ITEM_CATEGORY_LABELS: Record<string, string> = {
  ball: 'Poké Balls',
  potion: 'Potions',
  key: 'Key Items',
  evolution: 'Evolution',
  vitamin: 'Vitamins',
  candy: 'Candies',
  battle: 'Battle Items',
  badge: 'Badges',
  Binder: 'TCG Binders',
  'booster-pack': 'Booster Packs',
  valuable: 'Valuables',
  tm: 'TMs',
  'scratch-card': 'Scratchcards',
  berry: 'Berries',
  'ability-patch': 'Ability Patches',
  books: 'Books',
  misc: 'Miscellaneous',
}

export type InventoryDisplayGroup =
  | 'encounter'
  | 'crafting'
  | 'tcg'
  | 'key-items'
  | 'tms'
  | 'training'

export type InventoryDisplaySubCategory =
  | 'capture-tools'
  | 'battle-kit'
  | 'encounter-tools'
  | 'candies'
  | 'berries'
  | 'materials'
  | 'dyes'
  | 'gems'
  | 'powder'
  | 'binders'
  | 'booster-packs'
  | 'currency'
  | 'key-items'
  | 'badges'
  | 'evolution-items'
  | 'tms'
  | 'vitamins'
  | 'ability-patches'
  | 'trainer'
  | 'scratch-cards'
  | 'books'
  | 'rumble-figures'

export const INVENTORY_GROUP_LABELS: Record<InventoryDisplayGroup, string> = {
  encounter: 'Encounter',
  crafting: 'Crafting',
  tcg: 'Collections',
  'key-items': 'Key Items',
  tms: 'TMs/HMs',
  training: 'Training',
}

export const INVENTORY_SUBCATEGORY_LABELS: Record<InventoryDisplaySubCategory, string> = {
  'capture-tools': 'Balls',
  'battle-kit': 'Battle',
  'encounter-tools': 'Tools',
  candies: 'Candies',
  berries: 'Berries',
  materials: 'Materials',
  dyes: 'Dyes',
  gems: 'Gems',
  powder: 'Powder',
  binders: 'Binders',
  'booster-packs': 'Booster Packs',
  currency: 'Currency',
  'key-items': 'Key Items',
  badges: 'Badges',
  'evolution-items': 'Evolution',
  tms: 'TMs',
  vitamins: 'Vitamins',
  'ability-patches': 'Ability Patches',
  trainer: 'Trainer',
  'scratch-cards': 'Scratch Cards',
  books: 'Books',
  'rumble-figures': 'Rumble',
}

export const INVENTORY_GROUP_ORDER: InventoryDisplayGroup[] = [
  'encounter',
  'crafting',
  'tcg',
  'key-items',
  'tms',
  'training',
]

export const INVENTORY_SUBCATEGORY_ORDER: Record<
  InventoryDisplayGroup,
  InventoryDisplaySubCategory[]
> = {
  encounter: ['capture-tools', 'battle-kit', 'encounter-tools'],
  crafting: ['materials', 'dyes', 'gems', 'powder', 'berries'],
  tcg: ['binders', 'booster-packs', 'rumble-figures'],
  'key-items': ['currency', 'key-items', 'badges', 'books', 'scratch-cards'],
  tms: ['tms'],
  training: [
    'candies',
    'evolution-items',
    'vitamins',
    'ability-patches',
    'trainer',
  ],
}

const POKEMON_TYPE_NAMES = new Set<PokemonTypeName>([
  'normal',
  'fire',
  'water',
  'electric',
  'grass',
  'ice',
  'fighting',
  'poison',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
])

export const PRE_ENCOUNTER_ONLY_ITEM_IDS = new Set([
  'repel',
  'super-repel',
  'max-repel',
])

const MID_ENCOUNTER_UTILITY_ITEMS = new Set(['escape-rope', 'chaos-stone'])

const ENCOUNTER_UTILITY_ITEMS = new Set([
  'escape-rope',
  'repel',
  'super-repel',
  'max-repel',
  'chaos-stone',
])

const ARTISAN_MATERIAL_PREFIXES = [
  'wood-scraps-',
  'broken-ball-',
  'discarded-rubbish',
  'soft-fluff-',
  'wing-feather-',
  'metal-scrap-',
  'electric-component-',
  'aqua-solvent-',
  'cinder-shard-',
  'frost-crystal-',
  'grip-weave-',
  'toxic-resin-',
  'terra-dust-',
  'mind-thread-',
  'chitin-fragment-',
  'small-stone-',
  'spirit-wisp-',
  'drake-scale-',
  'shadow-fiber-',
  'pixie-powder-',
  'poke-powder-',
  'paint-',
  'nut-',
] as const

export function getTypeLureType(itemId: string): PokemonTypeName | null {
  if (!itemId.endsWith('-lure')) return null

  const type = itemId
    .replace('-lure', '')
    .replace(/^advanced-/, '')
    .replace(/^master-/, '')
  return POKEMON_TYPE_NAMES.has(type as PokemonTypeName) ? (type as PokemonTypeName) : null
}

export function getTypeLureTier(itemId: string): 1 | 2 | 3 {
  if (itemId.startsWith('master-')) return 3
  if (itemId.startsWith('advanced-')) return 2
  return 1
}

export function getTypeLureEncounterRollCount(itemId: string): 2 | 3 | 5 {
  const tier = getTypeLureTier(itemId)
  if (tier === 3) return 5
  if (tier === 2) return 3
  return 2
}

export function getTypeLureAnswerEquivalent(itemId: string): number {
  const tier = getTypeLureTier(itemId)
  if (tier === 3) return 5
  if (tier === 2) return 3.5
  return 2.5
}

export function isTypeLureItem(item: Pick<Item, 'id' | 'category'>): boolean {
  return item.category === 'misc' && getTypeLureType(item.id) !== null
}

export function getEncounterSecondChanceModifier(
  item: Pick<Item, 'effects'>,
): number {
  return item.effects?.encounterSecondChanceModifier || 0
}

export function isSecondChanceEncounterItem(
  item: Pick<Item, 'effects'>,
): boolean {
  return getEncounterSecondChanceModifier(item) > 0
}

export function isPreEncounterOnlyItem(item: Pick<Item, 'id'>): boolean {
  return PRE_ENCOUNTER_ONLY_ITEM_IDS.has(item.id)
}

export function isRepelItemId(itemId: string): boolean {
  return PRE_ENCOUNTER_ONLY_ITEM_IDS.has(itemId)
}

export function isEncounterSpawnItem(
  item: Pick<Item, 'id' | 'category'>,
): boolean {
  return isRepelItemId(item.id) || isTypeLureItem(item)
}

export function isCatchEncounterSpawnItem(
  item: Pick<Item, 'id' | 'category' | 'effects'>,
): boolean {
  return isEncounterSpawnItem(item) || Boolean(item.effects?.encounterNature)
}

export function isMidEncounterUsableItem(
  item: Pick<Item, 'id' | 'category' | 'effects'>,
): boolean {
  if (isSecondChanceEncounterItem(item)) return true
  if (MID_ENCOUNTER_UTILITY_ITEMS.has(item.id)) return true
  return item.category === 'misc' && isTypeLureItem(item)
}

export function isEncounterUtilityItem(
  item: Pick<Item, 'id' | 'category' | 'effects'>,
): boolean {
  if (isSecondChanceEncounterItem(item)) return true
  if (item.effects?.encounterNature) return true
  if (ENCOUNTER_UTILITY_ITEMS.has(item.id)) return true
  return item.category === 'misc' && isTypeLureItem(item)
}

export function isEncounterItemUsableForPokemon(
  item: Pick<Item, 'id' | 'category'>,
  pokemonTypes: string[] = [],
): boolean {
  const lureType = isTypeLureItem(item) ? getTypeLureType(item.id) : null
  if (!lureType) return true

  return pokemonTypes.some((type) => type.toLowerCase() === lureType)
}

export function isCraftingMaterialItem(item: Pick<Item, 'id' | 'category'>): boolean {
  if (item.category === 'tm') return false
  if (item.id === 'empty-foil-pack' || item.id === 'slowpoke-tail') return true
  if (item.id.endsWith('-gem')) return true
  return ARTISAN_MATERIAL_PREFIXES.some((prefix) => item.id.startsWith(prefix))
}

export function getInventoryDisplayPlacement(item: Item): {
  group: InventoryDisplayGroup
  subCategory: InventoryDisplaySubCategory
} {
  if (item.id === 'rumble-pack') return { group: 'tcg', subCategory: 'booster-packs' }
  if (item.rumbleFigure) return { group: 'tcg', subCategory: 'rumble-figures' }
  if (
    item.effects?.grantSkillXp ||
    item.effects?.grantPokemonResearchXp ||
    item.effects?.unlockResearchTmsThroughLevel ||
    item.effects?.grantRandomPokemonMaterials ||
    item.effects?.grantRandomDyeNuts ||
    item.effects?.grantRandomPoolItems ||
    item.effects?.openRewards
  ) {
    return { group: 'training', subCategory: 'trainer' }
  }

  if (item.id.includes('journal') || item.id === 'mt-moon-expedition-map') {
    return { group: 'key-items', subCategory: 'books' }
  }

  if (item.category === 'scratch-card') {
    return { group: 'key-items', subCategory: 'scratch-cards' }
  }

  if (
    item.id === 'day-care-fence-wood' ||
    item.id === 'day-care-clay-brick' ||
    item.id === 'hiker-boots' ||
    item.id === 'hiker-clothes' ||
    item.id === 'hiker-gloves' ||
    item.id === 'tiny-bug-armour' ||
    item.id === 'sweet-flower' ||
    item.id === 'scrip'
  ) {
    return { group: 'key-items', subCategory: 'key-items' }
  }

  if (item.id === 'neutral-stone') {
    return { group: 'crafting', subCategory: 'materials' }
  }

  if (item.id.startsWith('dried-')) {
    return { group: 'crafting', subCategory: 'dyes' }
  }

  if (isCraftingMaterialItem(item)) {
    if (item.id.endsWith('-gem')) {
      return { group: 'crafting', subCategory: 'gems' }
    }
    if (
      item.id.startsWith('nut-') ||
      item.id.startsWith('paint-')
    ) {
      return { group: 'crafting', subCategory: 'dyes' }
    }
    if (item.id.startsWith('poke-powder-')) {
      return { group: 'crafting', subCategory: 'powder' }
    }
    return { group: 'crafting', subCategory: 'materials' }
  }

  switch (item.category) {
    case 'ball':
      return { group: 'encounter', subCategory: 'capture-tools' }
    case 'potion':
    case 'battle':
      return { group: 'encounter', subCategory: 'battle-kit' }
    case 'candy':
      return { group: 'training', subCategory: 'candies' }
    case 'berry':
      return { group: 'crafting', subCategory: 'berries' }
    case 'Binder':
      return { group: 'tcg', subCategory: 'binders' }
    case 'booster-pack':
      return { group: 'tcg', subCategory: 'booster-packs' }
    case 'key':
      if (item.moveId) return { group: 'tms', subCategory: 'tms' }
      return { group: 'key-items', subCategory: 'key-items' }
    case 'badge':
      return { group: 'key-items', subCategory: 'badges' }
    case 'evolution':
      return { group: 'training', subCategory: 'evolution-items' }
    case 'tm':
      return { group: 'tms', subCategory: 'tms' }
    case 'valuable':
      return { group: 'crafting', subCategory: 'materials' }
    case 'vitamin':
      return { group: 'training', subCategory: 'vitamins' }
    case 'ability-patch':
      return { group: 'training', subCategory: 'ability-patches' }
    case 'books':
      return { group: 'key-items', subCategory: 'books' }
    case 'misc':
      return isEncounterUtilityItem(item)
        ? { group: 'encounter', subCategory: 'encounter-tools' }
        : { group: 'key-items', subCategory: 'key-items' }
    default:
      return { group: 'key-items', subCategory: 'key-items' }
  }
}

export function getInventorySubCategoryLabel(subCategory: string): string {
  return INVENTORY_SUBCATEGORY_LABELS[subCategory as InventoryDisplaySubCategory] || 'Items'
}
