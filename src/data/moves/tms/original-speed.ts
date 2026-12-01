import type { PokemonTypeName } from '@/data/items'
import { allPokemon } from '@/data/pokemon'
import { EVOLUTIONS } from '@/data/evolutions'
import type { MoveConfig } from '../types'
import { NORMAL_TM_MOVES } from './normal'
import { FIRE_TM_MOVES } from './fire'
import { WATER_TM_MOVES } from './water'
import { ELECTRIC_TM_MOVES } from './electric'
import { GRASS_TM_MOVES } from './grass'
import { ICE_TM_MOVES } from './ice'
import { FIGHTING_TM_MOVES } from './fighting'
import { POISON_TM_MOVES } from './poison'
import { GROUND_TM_MOVES } from './ground'
import { FLYING_TM_MOVES } from './flying'
import { PSYCHIC_TM_MOVES } from './psychic'
import { BUG_TM_MOVES } from './bug'
import { ROCK_TM_MOVES } from './rock'
import { GHOST_TM_MOVES } from './ghost'
import { DRAGON_TM_MOVES } from './dragon'
import { DARK_TM_MOVES } from './dark'
import { STEEL_TM_MOVES } from './steel'
import { FAIRY_TM_MOVES } from './fairy'

type OriginalEffect =
  | 'speed-up'
  | 'attack-up'
  | 'speed-down'
  | 'poison'
  | 'burn'
  | 'paralysis'
  | 'frostbite'
  | 'flinch'
  | 'multi-hit'
  | 'pivot'
  | 'drain'
  | 'recoil'
  | 'critical'
  | 'speed-contest'
  | 'status-speed'
  | 'status-defense'
  | 'status-attack'
  | 'attack-down'
  | 'defense-down'
  | 'special-attack-down'
  | 'special-defense-down'
  | 'accuracy-down'
  | 'accuracy-up'
  | 'evasion-up'
  | 'confusion'
  | 'sleep'
  | 'stat-reset'
  | 'next-hit'
  | 'accuracy-bypass'
  | 'status-cure'
  | 'conditional-super-effective'
  | 'conditional-target-status'
  | 'conditional-low-hp'
  | 'conditional-user-stage'
  | 'conditional-user-hit'
  | 'conditional-target-stage'
  | 'conditional-switching'
  | 'conditional-no-item'
  | 'ignore-defense-stages'
  | 'target-attack'
  | 'always-hit'

type OriginalMoveSpec = {
  id: string
  name: string
  type: PokemonTypeName
  damage: number
  accuracy: number
  researchLevel: number
  users: string[]
  effect: OriginalEffect
}

// These original moves fill thin Speed-type coverage. `users` is the move's
// compatibility list; only the single form recorded in
// ORIGINAL_SPEED_TM_RESEARCHER_BY_MOVE receives it from TM Research. Damage
// remains a multiplier against the shared 50 BP battle baseline.
const ORIGINAL_SPEED_MOVE_SPECS: OriginalMoveSpec[] = [
  {
    id: 'quickstep-jab',
    name: 'Quickstep Jab',
    type: 'normal',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '586-summer', '734', '732', '731', '944',
      '21', '217', '399', '929', '915',
      '676-matron', '162',
    ],
    effect: 'speed-up',
  },
  {
    id: 'whirring-pounce',
    name: 'Whirring Pounce',
    type: 'normal',
    damage: 1.1,
    accuracy: 95,
    researchLevel: 2,
    users: [
      '676-heart', '431', '432', '505', '931',
      '667', '676-dandy', '676-la-reine', '264', '217',
      '10260', '916',
    ],
    effect: 'flinch',
  },
  {
    id: 'skittering-combo',
    name: 'Skittering Combo',
    type: 'normal',
    damage: 0.42,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '659', '446', '287', '301', '676-kabuki',
      '661', '424', '400', '474', '832',
      '924', '928',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'fleet-foot-feint',
    name: 'Fleet-Foot Feint',
    type: 'normal',
    damage: 1.25,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '431', '507', '519', '676-debutante', '676',
      '676-dandy', '474', '831', '10262', '916',
      '915', '627',
    ],
    effect: 'speed-contest',
  },
  {
    id: 'ribbon-rush',
    name: 'Ribbon Rush',
    type: 'normal',
    damage: 1.4,
    accuracy: 90,
    researchLevel: 4,
    users: [
      '676-heart', '676-star', '432', '734', '504',
      '676-pharaoh', '676-debutante', '108', '772', '424',
      '924', '586-winter',
    ],
    effect: 'pivot',
  },
  {
    id: 'windup-whirl',
    name: 'Windup Whirl',
    type: 'normal',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '659', '586-summer', '446', '507', '463',
      '301', '772', '676-diamond', '831', '832',
      '174', '163',
    ],
    effect: 'status-speed',
  },

  {
    id: 'cinder-skate',
    name: 'Cinder Skate',
    type: 'fire',
    damage: 0.85,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '636', '467', '514', '10229', '136',
      '77', '58', '994',
    ],
    effect: 'speed-up',
  },
  {
    id: 'flare-dart',
    name: 'Flare Dart',
    type: 'fire',
    damage: 1.15,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '850', '935', '136', '77', '58',
      '757', '218', '838',
    ],
    effect: 'burn',
  },
  {
    id: 'sparkcoal-flurry',
    name: 'Sparkcoal Flurry',
    type: 'fire',
    damage: 0.38,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '636', '467', '514', '850', '935',
      '667', '77', '838',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'blazebreaker-dash',
    name: 'Blazebreaker Dash',
    type: 'fire',
    damage: 1.4,
    accuracy: 90,
    researchLevel: 3,
    users: [
      '636', '467', '514', '850', '935',
      '58', '218', '994',
    ],
    effect: 'pivot',
  },
  {
    id: 'hearthrush',
    name: 'Hearthrush',
    type: 'fire',
    damage: 1.55,
    accuracy: 90,
    researchLevel: 5,
    users: [
      '636', '10229', '136', '667', '77',
      '662', '757', '838',
    ],
    effect: 'recoil',
  },
  {
    id: 'flashforge-kick',
    name: 'Flashforge Kick',
    type: 'fire',
    damage: 1.2,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '467', '514', '850', '10229', '935',
      '607', '662', '838',
    ],
    effect: 'attack-up',
  },
  {
    id: 'banked-embers',
    name: 'Banked Embers',
    type: 'fire',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '10229', '136', '607', '667', '58',
      '662', '757', '218',
    ],
    effect: 'status-defense',
  },

  {
    id: 'ripple-skip',
    name: 'Ripple Skip',
    type: 'water',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '60', '223', '515', '10247', '960',
      '117', '119', '422', '400', '418',
      '535', '536', '184',
    ],
    effect: 'speed-up',
  },
  {
    id: 'undertow-flick',
    name: 'Undertow Flick',
    type: 'water',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '98', '10324', '564', '515', '580',
      '341', '10258', '10127', '690', '118',
      '55', '833', '186',
    ],
    effect: 'speed-down',
  },
  {
    id: 'sprayline-barrage',
    name: 'Sprayline Barrage',
    type: 'water',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '457', '223', '10259', '963', '10016',
      '140', '693', '86', '419', '535',
      '594', '550', '194',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'current-cutter',
    name: 'Current Cutter',
    type: 'water',
    damage: 1.25,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '456', '230', '339', '349', '978',
      '117', '55', '746', '86', '779',
      '422', '422-east', '833',
    ],
    effect: 'speed-contest',
  },
  {
    id: 'breakwater-sprint',
    name: 'Breakwater Sprint',
    type: 'water',
    damage: 1.4,
    accuracy: 90,
    researchLevel: 4,
    users: [
      '245', '565', '349', '10016', '692',
      '746', '419', '270', '318', '847',
      '846', '364', '186',
    ],
    effect: 'pivot',
  },
  {
    id: 'tideline-recovery',
    name: 'Tideline Recovery',
    type: 'water',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 3,
    users: [
      '456', '458', '245', '341', '10127',
      '138', '693', '752', '594', '991',
      '170', '184', '195',
    ],
    effect: 'drain',
  },

  {
    id: 'voltskip',
    name: 'Voltskip',
    type: 'electric',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '309', '939', '938', '10110', '921',
      '995', '180', '181',
    ],
    effect: 'speed-up',
  },
  {
    id: 'arc-snap',
    name: 'Arc Snap',
    type: 'electric',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '466', '871', '940', '938', '135',
      '523', '848', '595',
    ],
    effect: 'paralysis',
  },
  {
    id: 'coilflash-rattle',
    name: 'Coilflash Rattle',
    type: 'electric',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '587', '940', '309', '939', '523',
      '835', '921', '181',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'switchback-spark',
    name: 'Switchback Spark',
    type: 'electric',
    damage: 1.3,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '466', '587', '10110', '135', '10045',
      '405', '921', '181',
    ],
    effect: 'pivot',
  },
  {
    id: 'thunderclap-lunge',
    name: 'Thunderclap Lunge',
    type: 'electric',
    damage: 1.5,
    accuracy: 90,
    researchLevel: 4,
    users: [
      '871', '941', '938', '10110', '405',
      '523', '595', '995',
    ],
    effect: 'recoil',
  },
  {
    id: 'livewire-rhythm',
    name: 'Livewire Rhythm',
    type: 'electric',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '940', '939', '10045', '405', '848',
      '835', '170', '180',
    ],
    effect: 'status-speed',
  },

  {
    id: 'leafskip',
    name: 'Leafskip',
    type: 'grass',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '672', '761', '762', '755', '270',
      '840', '986', '586-autumn', '187',
    ],
    effect: 'speed-up',
  },
  {
    id: 'briar-flick',
    name: 'Briar Flick',
    type: 'grass',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '1012', '511', '47', '45', '548',
      '590', '547', '829', '315',
    ],
    effect: 'speed-down',
  },
  {
    id: 'tendril-tap-dance',
    name: 'Tendril Tap Dance',
    type: 'grass',
    damage: 0.38,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '511', '345', '761', '420', '271',
      '829', '830', '315', '187',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'sunfleck-swerve',
    name: 'Sunfleck Swerve',
    type: 'grass',
    damage: 1.2,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '251', '586', '345', '951', '47',
      '756', '470', '591', '586-autumn',
    ],
    effect: 'speed-contest',
  },
  {
    id: 'thorntrail-dash',
    name: 'Thorntrail Dash',
    type: 'grass',
    damage: 1.4,
    accuracy: 90,
    researchLevel: 4,
    users: [
      '586', '951', '114', '762', '755',
      '420', '830', '929', '586-winter',
    ],
    effect: 'pivot',
  },
  {
    id: 'pollen-pulse',
    name: 'Pollen Pulse',
    type: 'grass',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 3,
    users: [
      '948', '114', '742', '753', '413',
      '598', '548', '267', '928',
    ],
    effect: 'drain',
  },

  {
    id: 'snowheel',
    name: 'Snowheel',
    type: 'ice',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '220', '872', '875', '582', '896',
      '613', '471', '996',
    ],
    effect: 'speed-up',
  },
  {
    id: 'frostline-cut',
    name: 'Frostline Cut',
    type: 'ice',
    damage: 1.1,
    accuracy: 95,
    researchLevel: 2,
    users: [
      '220', '583', '10185', '974', '613',
      '471', '997', '996',
    ],
    effect: 'frostbite',
  },
  {
    id: 'hailpin-swarm',
    name: 'Hailpin Swarm',
    type: 'ice',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '220', '872', '875', '582', '583',
      '896', '974', '364',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'glacier-skate',
    name: 'Glacier Skate',
    type: 'ice',
    damage: 1.25,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '875', '582', '10185', '613', '471',
      '997', '996', '991',
    ],
    effect: 'speed-contest',
  },
  {
    id: 'whiteout-ricochet',
    name: 'Whiteout Ricochet',
    type: 'ice',
    damage: 1.45,
    accuracy: 90,
    researchLevel: 4,
    users: [
      '582', '896', '10185', '974', '471',
      '364', '996', '991',
    ],
    effect: 'pivot',
  },
  {
    id: 'snowmelt-siphon',
    name: 'Snowmelt Siphon',
    type: 'ice',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 3,
    users: [
      '220', '872', '583', '10185', '974',
      '613', '997', '364',
    ],
    effect: 'drain',
  },
  {
    id: 'stillwinter-focus',
    name: 'Stillwinter Focus',
    type: 'ice',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '872', '875', '582', '583', '896',
      '471', '996', '991',
    ],
    effect: 'status-defense',
  },

  {
    id: 'heel-turn-strike',
    name: 'Heel-Turn Strike',
    type: 'fighting',
    damage: 0.85,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '638', '447', '1006', '1014', '889',
      '973', '10189', '988',
    ],
    effect: 'speed-up',
  },
  {
    id: 'crossstep-blow',
    name: 'Crossstep Blow',
    type: 'fighting',
    damage: 1.1,
    accuracy: 95,
    researchLevel: 2,
    users: [
      '638', '639', '447', '1006', '1014',
      '889', '10189', '988',
    ],
    effect: 'flinch',
  },
  {
    id: 'rapid-reprisal',
    name: 'Rapid Reprisal',
    type: 'fighting',
    damage: 1.2,
    accuracy: 100,
    researchLevel: 3,
    users: [
      '638', '639', '1014', '889', '973',
      '10189', '783', '988',
    ],
    effect: 'speed-contest',
  },
  {
    id: 'sash-breaker',
    name: 'Sash Breaker',
    type: 'fighting',
    damage: 1.4,
    accuracy: 90,
    researchLevel: 4,
    users: [
      '638', '639', '1006', '889', '973',
      '10189', '783', '988',
    ],
    effect: 'recoil',
  },
  {
    id: 'ringstep-combination',
    name: 'Ringstep Combination',
    type: 'fighting',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '638', '639', '447', '1006', '1014',
      '889', '973', '10189',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'corner-cut-palm',
    name: 'Corner-Cut Palm',
    type: 'fighting',
    damage: 1.25,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '638', '639', '447', '1006', '1014',
      '10189', '783', '988',
    ],
    effect: 'pivot',
  },
  {
    id: 'breath-before-impact',
    name: 'Breath Before Impact',
    type: 'fighting',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '639', '447', '1006', '1014', '889',
      '973', '10189', '783',
    ],
    effect: 'status-attack',
  },

  {
    id: 'venom-skip',
    name: 'Venom Skip',
    type: 'poison',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '451', '1016', '10253', '33', '30',
      '48', '10299', '316',
    ],
    effect: 'speed-up',
  },
  {
    id: 'needle-drift',
    name: 'Needle Drift',
    type: 'poison',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '451', '1015', '944', '969', '691',
      '33', '591', '10299',
    ],
    effect: 'poison',
  },
  {
    id: 'toxin-tick-tock',
    name: 'Toxin Tick-Tock',
    type: 'poison',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '944', '969', '691', '757', '591',
      '590', '595', '316',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'caustic-cutback',
    name: 'Caustic Cutback',
    type: 'poison',
    damage: 1.2,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '451', '1016', '1015', '690', '33',
      '747', '10299', '316',
    ],
    effect: 'speed-down',
  },
  {
    id: 'spiteful-sidestep',
    name: 'Spiteful Sidestep',
    type: 'poison',
    damage: 1.4,
    accuracy: 90,
    researchLevel: 4,
    users: [
      '1015', '690', '691', '30', '45',
      '48', '848', '315',
    ],
    effect: 'pivot',
  },
  {
    id: 'alkaloid-ambush',
    name: 'Alkaloid Ambush',
    type: 'poison',
    damage: 1.3,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '1016', '1015', '10253', '691', '747',
      '45', '48', '590',
    ],
    effect: 'critical',
  },
  {
    id: 'venomous-vigil',
    name: 'Venomous Vigil',
    type: 'poison',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '451', '1016', '10253', '30', '747',
      '10299', '994', '316',
    ],
    effect: 'status-defense',
  },

  {
    id: 'dust-devil-dart',
    name: 'Dust-Devil Dart',
    type: 'ground',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '450', '443', '247', '770', '75',
      '529', '551', '195',
    ],
    effect: 'speed-up',
  },
  {
    id: 'scree-skipper',
    name: 'Scree Skipper',
    type: 'ground',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '231', '339', '10004', '51', '529',
      '843', '990', '194',
    ],
    effect: 'speed-down',
  },
  {
    id: 'sandspur-scramble',
    name: 'Sandspur Scramble',
    type: 'ground',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '231', '329', '948', '51', '770',
      '75', '10106', '194',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'faultline-feint',
    name: 'Faultline Feint',
    type: 'ground',
    damage: 1.25,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '444', '443', '329', '51', '536',
      '551', '10106', '195',
    ],
    effect: 'speed-contest',
  },
  {
    id: 'grit-runner',
    name: 'Grit Runner',
    type: 'ground',
    damage: 1.4,
    accuracy: 90,
    researchLevel: 4,
    users: [
      '450', '444', '247', '948', '10004',
      '529', '536', '990',
    ],
    effect: 'pivot',
  },
  {
    id: 'shifting-scree',
    name: 'Shifting Scree',
    type: 'ground',
    damage: 1.2,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '450', '339', '10004', '75', '529',
      '843', '990', '10106',
    ],
    effect: 'attack-up',
  },
  {
    id: 'quiet-before-quake',
    name: 'Quiet Before Quake',
    type: 'ground',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '444', '443', '231', '10253', '339',
      '75', '843', '195',
    ],
    effect: 'status-speed',
  },

  {
    id: 'updraft-flick',
    name: 'Updraft Flick',
    type: 'flying',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '10140', '661', '662', '414', '276',
      '822', '821', '10261',
    ],
    effect: 'speed-up',
  },
  {
    id: 'tailwind-tap',
    name: 'Tailwind Tap',
    type: 'flying',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '731', '10141', '10137', '10138', '21',
      '397', '822', '10261',
    ],
    effect: 'flinch',
  },
  {
    id: 'featherline-flurry',
    name: 'Featherline Flurry',
    type: 'flying',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '566', '519', '587', '941', '10142',
      '10139', '774', '10262',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'crosswind-cutover',
    name: 'Crosswind Cutover',
    type: 'flying',
    damage: 1.3,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '931', '10137', '973', '714', '397',
      '821', '993', '627',
    ],
    effect: 'pivot',
  },
  {
    id: 'cloudbreak-dive',
    name: 'Cloudbreak Dive',
    type: 'flying',
    damage: 1.55,
    accuracy: 90,
    researchLevel: 5,
    users: [
      '458', '941', '10142', '10139', '714',
      '414', '397', '10260',
    ],
    effect: 'recoil',
  },
  {
    id: 'featherweight-focus',
    name: 'Featherweight Focus',
    type: 'flying',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '732', '519', '10141', '10138', '21',
      '415', '821', '163',
    ],
    effect: 'status-speed',
  },
  {
    id: 'galehook',
    name: 'Galehook',
    type: 'flying',
    damage: 1.25,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '732', '580', '10136', '10139', '276',
      '993', '10260', '10262',
    ],
    effect: 'speed-contest',
  },

  {
    id: 'mindskip',
    name: 'Mindskip',
    type: 'psychic',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '574', '856', '686', '677', '202',
      '985', '10051', '196',
    ],
    effect: 'speed-up',
  },
  {
    id: 'thought-thread',
    name: 'Thought Thread',
    type: 'psychic',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '857', '326', '338', '955', '677',
      '790', '10213', '360',
    ],
    effect: 'speed-down',
  },
  {
    id: 'afterimage-orbit',
    name: 'Afterimage Orbit',
    type: 'psychic',
    damage: 1.25,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '282', '518', '857', '789', '790',
      '202', '151', '196',
    ],
    effect: 'speed-contest',
  },
  {
    id: 'lucid-lunge',
    name: 'Lucid Lunge',
    type: 'psychic',
    damage: 1.4,
    accuracy: 90,
    researchLevel: 4,
    users: [
      '856', '518', '857', '326', '789',
      '985', '826', '10162',
    ],
    effect: 'pivot',
  },
  {
    id: 'synapse-skipper',
    name: 'Synapse Skipper',
    type: 'psychic',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 3,
    users: [
      '251', '326', '789', '10213', '360',
      '10162', '151', '196',
    ],
    effect: 'drain',
  },
  {
    id: 'still-mind-surge',
    name: 'Still-Mind Surge',
    type: 'psychic',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '574', '282', '955', '779', '790',
      '985', '826', '10162',
    ],
    effect: 'status-defense',
  },

  {
    id: 'wingcase-wink',
    name: 'Wingcase Wink',
    type: 'bug',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '736', '588', '412-sandy', '401', '268',
      '266', '314', '919',
    ],
    effect: 'speed-up',
  },
  {
    id: 'silkline-sting',
    name: 'Silkline Sting',
    type: 'bug',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '736', '953', '616', '664', '767',
      '401', '402', '824',
    ],
    effect: 'poison',
  },
  {
    id: 'chitin-chatter',
    name: 'Chitin Chatter',
    type: 'bug',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '588', '953', '414', '412', '413',
      '402', '824', '412-trash',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'nectar-nudge',
    name: 'Nectar Nudge',
    type: 'bug',
    damage: 1.1,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '10005', '412-sandy', '767', '742', '752',
      '266', '314', '919',
    ],
    effect: 'drain',
  },
  {
    id: 'molt-and-move',
    name: 'Molt-and-Move',
    type: 'bug',
    damage: 1.35,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '589', '665', '616', '617', '415',
      '267', '917', '412-trash',
    ],
    effect: 'pivot',
  },
  {
    id: 'needlewing-surge',
    name: 'Needlewing Surge',
    type: 'bug',
    damage: 1.6,
    accuracy: 90,
    researchLevel: 5,
    users: [
      '736', '347', '617', '412', '268',
      '826', '988', '917',
    ],
    effect: 'recoil',
  },
  {
    id: 'pupal-poise',
    name: 'Pupal Poise',
    type: 'bug',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '347', '10005', '665', '664', '617',
      '767', '415', '412',
    ],
    effect: 'status-defense',
  },

  {
    id: 'pebble-skip',
    name: 'Pebble Skip',
    type: 'rock',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '247', '950', '934', '140', '138',
      '744', '408', '837',
    ],
    effect: 'speed-up',
  },
  {
    id: 'shard-swerve',
    name: 'Shard Swerve',
    type: 'rock',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '566', '304', '934', '932', '10137',
      '969', '141', '696',
    ],
    effect: 'speed-down',
  },
  {
    id: 'gravel-gallop',
    name: 'Gravel Gallop',
    type: 'rock',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '703', '438', '347', '10140', '932',
      '141', '744', '525',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'strata-switch',
    name: 'Strata Switch',
    type: 'rock',
    damage: 1.25,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '438', '566', '565', '10136', '10138',
      '140', '774', '837',
    ],
    effect: 'pivot',
  },
  {
    id: 'basalt-breakdance',
    name: 'Basalt Breakdance',
    type: 'rock',
    damage: 1.45,
    accuracy: 90,
    researchLevel: 4,
    users: [
      '438', '564', '304', '345', '950',
      '10141', '141', '995',
    ],
    effect: 'recoil',
  },
  {
    id: 'quartz-quickdraw',
    name: 'Quartz Quickdraw',
    type: 'rock',
    damage: 1.2,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '639', '703', '338', '10140', '10136',
      '696', '408', '525',
    ],
    effect: 'critical',
  },
  {
    id: 'stone-skip-stance',
    name: 'Stone-Skip Stance',
    type: 'rock',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '338', '10142', '932', '744', '774',
      '408', '525', '837',
    ],
    effect: 'status-speed',
  },

  {
    id: 'phantom-prance',
    name: 'Phantom Prance',
    type: 'ghost',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '1012', '854', '885', '607', '429',
      '592', '987', '999',
    ],
    effect: 'speed-up',
  },
  {
    id: 'wisp-whip',
    name: 'Wisp Whip',
    type: 'ghost',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '1012', '854', '885', '897', '429',
      '592', '987', '999',
    ],
    effect: 'speed-down',
  },
  {
    id: 'afterglow-flurry',
    name: 'Afterglow Flurry',
    type: 'ghost',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '1012', '854', '885', '886', '429',
      '592', '987', '999',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'haunt-and-hasten',
    name: 'Haunt-and-Hasten',
    type: 'ghost',
    damage: 1.3,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '854', '885', '897', '886', '770',
      '429', '592', '999',
    ],
    effect: 'pivot',
  },
  {
    id: 'shade-step-siphon',
    name: 'Shade-Step Siphon',
    type: 'ghost',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 3,
    users: [
      '1012', '897', '886', '607', '770',
      '429', '592', '987',
    ],
    effect: 'drain',
  },
  {
    id: 'graveyard-gallop',
    name: 'Graveyard Gallop',
    type: 'ghost',
    damage: 1.6,
    accuracy: 90,
    researchLevel: 5,
    users: [
      '1012', '854', '885', '897', '886',
      '607', '770', '987',
    ],
    effect: 'recoil',
  },
  {
    id: 'lantern-lull',
    name: 'Lantern Lull',
    type: 'ghost',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '897', '886', '607', '770', '429',
      '592', '987', '999',
    ],
    effect: 'status-speed',
  },

  {
    id: 'scale-skip',
    name: 'Scale Skip',
    type: 'dragon',
    damage: 0.85,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '704', '633', '10322', '696', '610',
      '714', '372', '621',
    ],
    effect: 'speed-up',
  },
  {
    id: 'ripplewing-rapier',
    name: 'Ripplewing Rapier',
    type: 'dragon',
    damage: 1.1,
    accuracy: 95,
    researchLevel: 2,
    users: [
      '704', '230', '10323', '10322', '10258',
      '978', '782', '372',
    ],
    effect: 'flinch',
  },
  {
    id: 'coilcrest-flurry',
    name: 'Coilcrest Flurry',
    type: 'dragon',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '634', '704', '633', '444', '329',
      '10259', '978', '840',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'skyline-serpent',
    name: 'Skyline Serpent',
    type: 'dragon',
    damage: 1.25,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '230', '10322', '886', '10045', '610',
      '782', '371', '621',
    ],
    effect: 'speed-contest',
  },
  {
    id: 'dragonfly-cutback',
    name: 'Dragonfly Cutback',
    type: 'dragon',
    damage: 1.4,
    accuracy: 90,
    researchLevel: 4,
    users: [
      '10324', '10323', '10259', '10258', '783',
      '840', '372', '371',
    ],
    effect: 'pivot',
  },
  {
    id: 'tailwind-talon',
    name: 'Tailwind Talon',
    type: 'dragon',
    damage: 1.2,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '634', '10324', '696', '714', '782',
      '997', '372', '371',
    ],
    effect: 'attack-up',
  },
  {
    id: 'hatchling-haste',
    name: 'Hatchling Haste',
    type: 'dragon',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '230', '10323', '10322', '10258', '610',
      '782', '371', '621',
    ],
    effect: 'status-speed',
  },

  {
    id: 'shadow-skip',
    name: 'Shadow Skip',
    type: 'dark',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '633', '510', '686', '318', '828',
      '827', '986', '10175',
    ],
    effect: 'speed-up',
  },
  {
    id: 'blindside-bite',
    name: 'Blindside Bite',
    type: 'dark',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '430', '510', '318', '551', '828',
      '827', '10175', '197',
    ],
    effect: 'flinch',
  },
  {
    id: 'nightfall-flicker',
    name: 'Nightfall Flicker',
    type: 'dark',
    damage: 1.25,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '634', '430', '510', '686', '828',
      '986', '10175', '197',
    ],
    effect: 'speed-contest',
  },
  {
    id: 'moonless-cutover',
    name: 'Moonless Cutover',
    type: 'dark',
    damage: 1.4,
    accuracy: 90,
    researchLevel: 4,
    users: [
      '633', '510', '828', '827', '986',
      '993', '10175', '197',
    ],
    effect: 'pivot',
  },
  {
    id: 'blackout-barrage',
    name: 'Blackout Barrage',
    type: 'dark',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '430', '510', '318', '551', '828',
      '827', '986', '993',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'last-light-lunge',
    name: 'Last-Light Lunge',
    type: 'dark',
    damage: 1.6,
    accuracy: 90,
    researchLevel: 5,
    users: [
      '634', '633', '430', '686', '318',
      '993', '10175', '197',
    ],
    effect: 'recoil',
  },
  {
    id: 'quiet-ambition',
    name: 'Quiet Ambition',
    type: 'dark',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '634', '430', '686', '551', '828',
      '827', '10175', '197',
    ],
    effect: 'status-attack',
  },

  {
    id: 'tin-toe-tackle',
    name: 'Tin-Toe Tackle',
    type: 'steel',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '589', '863', '304', '808', '957',
      '958', '597', '374',
    ],
    effect: 'speed-up',
  },
  {
    id: 'hinge-hustle',
    name: 'Hinge Hustle',
    type: 'steel',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '589', '863', '304', '808', '957',
      '10005', '598', '374',
    ],
    effect: 'speed-down',
  },
  {
    id: 'needle-nut-rush',
    name: 'Needle-Nut Rush',
    type: 'steel',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '863', '808', '957', '958', '598',
      '597', '374', '990',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'alloy-arcade',
    name: 'Alloy Arcade',
    type: 'steel',
    damage: 1.25,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '589', '863', '808', '957', '10005',
      '598', '597', '10106',
    ],
    effect: 'speed-contest',
  },
  {
    id: 'magnet-ricochet',
    name: 'Magnet Ricochet',
    type: 'steel',
    damage: 1.4,
    accuracy: 90,
    researchLevel: 4,
    users: [
      '589', '304', '957', '958', '10005',
      '598', '990', '10106',
    ],
    effect: 'pivot',
  },
  {
    id: 'gearshift-glint',
    name: 'Gearshift Glint',
    type: 'steel',
    damage: 1.1,
    accuracy: 100,
    researchLevel: 3,
    users: [
      '589', '863', '304', '808', '958',
      '10005', '597', '374',
    ],
    effect: 'critical',
  },
  {
    id: 'polished-patience',
    name: 'Polished Patience',
    type: 'steel',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '863', '808', '957', '598', '597',
      '374', '990', '10106',
    ],
    effect: 'status-defense',
  },

  {
    id: 'glimmer-skip',
    name: 'Glimmer Skip',
    type: 'fairy',
    damage: 0.8,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '669-white', '700', '868', '685', '684',
      '669', '669-orange', '173',
    ],
    effect: 'speed-up',
  },
  {
    id: 'petal-prism-poke',
    name: 'Petal-Prism Poke',
    type: 'fairy',
    damage: 1.05,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '669-white', '682', '669', '742', '756',
      '669-blue', '669-yellow', '927',
    ],
    effect: 'paralysis',
  },
  {
    id: 'wishwhirl',
    name: 'Wishwhirl',
    type: 'fairy',
    damage: 0.4,
    accuracy: 100,
    researchLevel: 2,
    users: [
      '700', '868', '669-orange', '669-blue', '547',
      '173', '175', '174',
    ],
    effect: 'multi-hit',
  },
  {
    id: 'moonbeam-misdirect',
    name: 'Moonbeam Misdirect',
    type: 'fairy',
    damage: 1.25,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '282', '868', '684', '669-orange', '755',
      '669-yellow', '184', '10051',
    ],
    effect: 'speed-contest',
  },
  {
    id: 'sugarplum-switch',
    name: 'Sugarplum Switch',
    type: 'fairy',
    damage: 1.35,
    accuracy: 95,
    researchLevel: 3,
    users: [
      '700', '958', '682', '685', '927',
      '175', '174', '10051',
    ],
    effect: 'pivot',
  },
  {
    id: 'softglow-salve',
    name: 'Softglow Salve',
    type: 'fairy',
    damage: 0,
    accuracy: 100,
    researchLevel: 1,
    users: [
      '703', '682', '684', '756', '547',
      '927', '173', '175',
    ],
    effect: 'status-defense',
  },
]

function effectFields(effect: OriginalEffect): Partial<MoveConfig> {
  switch (effect) {
    case 'speed-up': return { buffs: [{ stat: 'speed', stages: 1 }] }
    case 'attack-up': return { buffs: [{ stat: 'attack', stages: 1 }] }
    case 'speed-down': return { debuffs: [{ stat: 'speed', stages: -1 }] }
    case 'poison': return { status: { id: 'poison', chance: 20, target: 'enemy' } }
    case 'burn': return { status: { id: 'burn', chance: 20, target: 'enemy' } }
    case 'paralysis': return { status: { id: 'paralysis', chance: 20, target: 'enemy' } }
    case 'frostbite': return { status: { id: 'frostbite', chance: 20, target: 'enemy' } }
    case 'flinch': return { interruptEnemyMove: 20 }
    case 'multi-hit': return { multiHit: { minHits: 2, maxHits: 3 } }
    case 'pivot': return { switchEffect: { type: 'self-pending' } }
    case 'drain': return { absorb: 20 }
    case 'recoil': return { selfDamage: { fraction: 8, trigger: 'on-hit' } }
    case 'critical': return { critChance: 15 }
    case 'speed-contest': return {
      contest: {
        attackerMetric: 'effective-stat:speed',
        comparison: 'greaterThan',
        success: { damageMultiplier: 1.25, preventCounter: true },
        failure: { damageMultiplier: 0.75 },
      },
    }
    case 'status-speed': return { target: 'self', damage: 0, buffs: [{ stat: 'speed', stages: 2 }] }
    case 'status-defense': return { target: 'self', damage: 0, buffs: [{ stat: 'defense', stages: 1 }, { stat: 'speed', stages: 1 }] }
    case 'status-attack': return { target: 'self', damage: 0, buffs: [{ stat: 'attack', stages: 1 }, { stat: 'speed', stages: 1 }] }
    case 'attack-down': return { debuffs: [{ stat: 'attack', stages: -1 }] }
    case 'defense-down': return { debuffs: [{ stat: 'defense', stages: -1 }] }
    case 'special-attack-down': return { debuffs: [{ stat: 'specialAttack', stages: -1 }] }
    case 'special-defense-down': return { debuffs: [{ stat: 'specialDefense', stages: -1 }] }
    case 'accuracy-down': return { debuffs: [{ stat: 'accuracy', stages: -1 }] }
    case 'accuracy-up': return { target: 'self', damage: 0, buffs: [{ stat: 'accuracy', stages: 1 }] }
    case 'evasion-up': return { target: 'self', damage: 0, buffs: [{ stat: 'evasion', stages: 1 }] }
    case 'confusion': return { status: { id: 'confusion', chance: 20, target: 'enemy' } }
    case 'sleep': return { status: { id: 'sleep', chance: 10, target: 'enemy' } }
    case 'stat-reset': return { target: 'enemy', damage: 0, statStageEffect: { type: 'reset', target: 'enemy' } }
    case 'next-hit': return { target: 'self', damage: 0, nextDamageModifier: { percent: 25, uses: 1, target: 'self' } }
    case 'accuracy-bypass': return { target: 'self', damage: 0, nextAccuracyBypass: { target: 'self', uses: 1 } }
    case 'status-cure': return { target: 'self', damage: 0, statusCure: { target: 'self', statuses: ['burn', 'poison', 'paralysis', 'frostbite', 'sleep', 'confusion'] } }
    case 'conditional-super-effective': return { conditionalDamageModifiers: [{ type: 'super-effective', multiplier: 1.25 }] }
    case 'conditional-target-status': return { conditionalDamageModifiers: [{ type: 'target-status', statuses: ['burn', 'poison', 'paralysis', 'frostbite', 'sleep'], multiplier: 1.5 }] }
    case 'conditional-low-hp': return { conditionalDamageModifiers: [{ type: 'target-current-hp-at-or-below-percent', percent: 30, multiplier: 1.5 }] }
    case 'conditional-user-stage': return { conditionalDamageModifiers: [{ type: 'user-positive-stat-stages', multiplier: 1.35 }] }
    case 'conditional-user-hit': return { conditionalDamageModifiers: [{ type: 'user-took-damage', multiplier: 1.5 }] }
    case 'conditional-target-stage': return { conditionalDamageModifiers: [{ type: 'target-positive-stat-stages', multiplier: 1.5 }] }
    case 'conditional-switching': return { conditionalDamageModifiers: [{ type: 'target-switching-out', multiplier: 1.5 }] }
    case 'conditional-no-item': return { conditionalDamageModifiers: [{ type: 'user-no-held-item', multiplier: 1.5 }] }
    case 'ignore-defense-stages': return { ignoreDefenderStatStages: true }
    case 'target-attack': return { damageStatSource: 'target' }
    case 'always-hit': return { alwaysHits: true, accuracy: 100 }
  }
}

function describeMove(spec: OriginalMoveSpec): string {
  const typeName = spec.type[0].toUpperCase() + spec.type.slice(1)
  const lead = `The user makes a quick ${typeName}-type strike with ${spec.name}.`
  switch (spec.effect) {
    case 'speed-up': return `${lead} Its momentum raises its Speed.`
    case 'attack-up': return `${lead} The follow-through sharpens its Attack.`
    case 'speed-down': return `${lead} The sudden angle throws off the target's pace.`
    case 'poison': return `${lead} The hit may leave the target poisoned.`
    case 'burn': return `${lead} The hit may burn the target.`
    case 'paralysis': return `${lead} The hit may paralyze the target.`
    case 'frostbite': return `${lead} The chill may leave the target frostbitten.`
    case 'flinch': return `${lead} Its abrupt timing may interrupt the target's move.`
    case 'multi-hit': return `${lead} The user lands two or three quick blows.`
    case 'pivot': return `${lead} The user can retreat and let an ally take its place.`
    case 'drain': return `${lead} The user recovers some health from the damage dealt.`
    case 'recoil': return `${lead} The force of the charge also hurts the user.`
    case 'critical': return `${lead} Its precise aim makes a critical hit more likely.`
    case 'speed-contest': return `${lead} It hits hard when the user is faster, but loses force when it is not.`
    case 'status-speed': return `The user practices ${spec.name}, sharply raising its Speed.`
    case 'status-defense': return `The user settles into ${spec.name}, raising its Defense and Speed.`
    case 'status-attack': return `The user focuses through ${spec.name}, raising its Attack and Speed.`
    case 'attack-down': return `${lead} The blow may weaken the target's Attack.`
    case 'defense-down': return `${lead} The impact may lower the target's Defense.`
    case 'special-attack-down': return `${lead} The strike may disrupt the target's Special Attack.`
    case 'special-defense-down': return `${lead} The strike may leave the target less guarded against special attacks.`
    case 'accuracy-down': return `${lead} Its feint may reduce the target's accuracy.`
    case 'accuracy-up': return `The user practices ${spec.name}, improving the accuracy of its attacks.`
    case 'evasion-up': return `The user practices ${spec.name}, making itself harder to hit.`
    case 'confusion': return `${lead} The sudden change of direction may confuse the target.`
    case 'sleep': return `${lead} The hypnotic rhythm may put the target to sleep.`
    case 'stat-reset': return `The user breaks the target's rhythm with ${spec.name}, resetting its stat changes.`
    case 'next-hit': return `The user sets up ${spec.name} to strengthen its next damaging move.`
    case 'accuracy-bypass': return `The user traces the target with ${spec.name}, ensuring its next attack will hit.`
    case 'status-cure': return `The user steadies itself with ${spec.name}, curing its major status conditions.`
    case 'conditional-super-effective': return `${lead} It hits harder when the attack is super effective.`
    case 'conditional-target-status': return `${lead} The user exploits a target already suffering a major status condition.`
    case 'conditional-low-hp': return `${lead} The strike is stronger against a badly weakened target.`
    case 'conditional-user-stage': return `${lead} The user's positive stat changes add force to the strike.`
    case 'conditional-user-hit': return `${lead} The user turns damage it recently took into momentum.`
    case 'conditional-target-stage': return `${lead} The user punishes a target that has raised its stats.`
    case 'conditional-switching': return `${lead} It catches extra momentum if the target is trying to switch out.`
    case 'conditional-no-item': return `${lead} The user strikes harder while it has no held item.`
    case 'ignore-defense-stages': return `${lead} The attack slips past the target's defensive stat changes.`
    case 'target-attack': return `${lead} The user turns the target's Attack against it.`
    case 'always-hit': return `${lead} Its precise trajectory cannot miss.`
  }
}

const MOVE_EFFECT_OVERRIDES: Partial<Record<string, OriginalEffect>> = {
  'ripple-skip': 'conditional-super-effective',
  'leafskip': 'conditional-target-status',
  'snowheel': 'defense-down',
  'heel-turn-strike': 'attack-down',
  'venom-skip': 'poison',
  'dust-devil-dart': 'accuracy-down',
  'mindskip': 'confusion',
  'wingcase-wink': 'conditional-user-hit',
  'pebble-skip': 'ignore-defense-stages',
  'phantom-prance': 'sleep',
  'scale-skip': 'conditional-user-stage',
  'shadow-skip': 'conditional-low-hp',
  'tin-toe-tackle': 'special-defense-down',
  'glimmer-skip': 'conditional-super-effective',

  'sparkcoal-flurry': 'burn',
  'coilflash-rattle': 'paralysis',
  'tendril-tap-dance': 'confusion',
  'toxin-tick-tock': 'poison',
  'sandspur-scramble': 'conditional-target-stage',
  'coilcrest-flurry': 'target-attack',
  'blackout-barrage': 'conditional-target-status',
  'needle-nut-rush': 'ignore-defense-stages',
  'wishwhirl': 'accuracy-down',

  'sunfleck-swerve': 'conditional-user-stage',
  'rapid-reprisal': 'conditional-user-hit',
  'faultline-feint': 'conditional-super-effective',
  'galehook': 'conditional-switching',
  'nightfall-flicker': 'conditional-low-hp',
  'moonbeam-misdirect': 'conditional-target-status',

  'blazebreaker-dash': 'conditional-user-hit',
  'whiteout-ricochet': 'frostbite',
  'corner-cut-palm': 'defense-down',
  'spiteful-sidestep': 'conditional-target-status',
  'grit-runner': 'conditional-target-stage',
  'lucid-lunge': 'conditional-user-stage',
  'molt-and-move': 'critical',
  'strata-switch': 'conditional-super-effective',
  'dragonfly-cutback': 'conditional-switching',
  'moonless-cutover': 'ignore-defense-stages',
  'magnet-ricochet': 'special-defense-down',
  'sugarplum-switch': 'conditional-no-item',

  'windup-whirl': 'next-hit',
  'banked-embers': 'accuracy-bypass',
  'livewire-rhythm': 'accuracy-up',
  'stillwinter-focus': 'stat-reset',
  'breath-before-impact': 'accuracy-up',
  'venomous-vigil': 'status-cure',
  'quiet-before-quake': 'evasion-up',
  'featherweight-focus': 'status-speed',
  'still-mind-surge': 'special-attack-down',
  'pupal-poise': 'status-defense',
  'stone-skip-stance': 'next-hit',
  'lantern-lull': 'accuracy-down',
  'hatchling-haste': 'status-attack',
  'quiet-ambition': 'stat-reset',
  'polished-patience': 'accuracy-up',
  'softglow-salve': 'status-cure',

  'undertow-flick': 'special-defense-down',
  'briar-flick': 'defense-down',
  'caustic-cutback': 'conditional-target-status',
  'scree-skipper': 'accuracy-down',
  'thought-thread': 'special-attack-down',
  'shard-swerve': 'conditional-low-hp',
  'wisp-whip': 'confusion',
  'hinge-hustle': 'attack-down',

  'thunderclap-lunge': 'paralysis',
  'sash-breaker': 'defense-down',
  'cloudbreak-dive': 'always-hit',
  'basalt-breakdance': 'conditional-target-status',
}

// Power/Tech analogues reviewed for damage balance. These values use the
// shared 50 BP baseline; multi-hit values are per hit unless an effect override
// replaces multi-hit with a single-hit effect.
const MOVE_DAMAGE_OVERRIDES: Record<string, number> = {
  'quickstep-jab': 1.1,
  'whirring-pounce': 1.2,
  'cinder-skate': 1.1,
  'flare-dart': 1.2,
  'sparkcoal-flurry': 1.1,
  hearthrush: 2,
  'ripple-skip': 1.1,
  'undertow-flick': 1.2,
  'tideline-recovery': 1.2,
  voltskip: 1.1,
  'arc-snap': 1.2,
  'coilflash-rattle': 1,
  'switchback-spark': 1.4,
  leafskip: 1.05,
  'briar-flick': 1.2,
  'tendril-tap-dance': 1.1,
  'pollen-pulse': 1.2,
  snowheel: 1.1,
  'frostline-cut': 1.2,
  'whiteout-ricochet': 1.5,
  'snowmelt-siphon': 1.2,
  'heel-turn-strike': 1.1,
  'crossstep-blow': 1.2,
  'tailwind-tap': 1.2,
  'corner-cut-palm': 1.4,
  'venom-skip': 1,
  'needle-drift': 1.1,
  'toxin-tick-tock': 1,
  'alkaloid-ambush': 1.5,
  'dust-devil-dart': 1,
  'scree-skipper': 1.1,
  'sandspur-scramble': 1,
  'faultline-feint': 1.4,
  'updraft-flick': 1.1,
  'crosswind-cutover': 1.4,
  'mindskip': 1.1,
  'thought-thread': 1.2,
  'synapse-skipper': 1.2,
  'needlewing-surge': 2,
  'pebble-skip': 1.1,
  'strata-switch': 1.4,
  'quartz-quickdraw': 1.5,
  'phantom-prance': 1.1,
  'wisp-whip': 1.2,
  'haunt-and-hasten': 1.4,
  'shade-step-siphon': 1.2,
  'graveyard-gallop': 2,
  'scale-skip': 1,
  'ripplewing-rapier': 1.2,
  'coilcrest-flurry': 1.4,
  'moonless-cutover': 1.6,
  'blackout-barrage': 1.1,
  'last-light-lunge': 2,
  'shadow-skip': 1,
  'blindside-bite': 1.2,
  'tin-toe-tackle': 1.1,
  'hinge-hustle': 1.2,
  'needle-nut-rush': 1.1,
  'gearshift-glint': 1.4,
  'glimmer-skip': 1.1,
  'petal-prism-poke': 1.2,
  wishwhirl: 1,
  'cloudbreak-dive': 1.6,
  'wingcase-wink': 1.2,
}

// Each type has a modest, existing Speed-TM compatibility anchor. Effect
// analogues add a narrower group of learners where the move has a clear
// counterpart. The current move's own curated users are always retained.
const COMPATIBILITY_CORE_ANALOG_BY_TYPE: Partial<Record<PokemonTypeName, string>> = {
  normal: 'rapid-spin',
  fire: 'flame-charge',
  water: 'aqua-jet',
  electric: 'thunder-shock',
  grass: 'razor-leaf',
  ice: 'ice-shard',
  fighting: 'double-kick',
  poison: 'swift-poison',
  ground: 'mud-bomb',
  flying: 'wing-attack',
  psychic: 'confusion',
  bug: 'pin-missile',
  rock: 'rock-blast',
  ghost: 'shadow-sneak',
  dragon: 'scale-shot',
  dark: 'pursuit',
  steel: 'bullet-punch',
  fairy: 'draining-kiss',
}

const COMPATIBILITY_EFFECT_ANALOGS: Partial<
  Record<PokemonTypeName, Partial<Record<OriginalEffect, string[]>>>
> = {
  normal: {
    flinch: ['fake-out'],
    'multi-hit': ['double-slap', 'tail-slap'],
    'next-hit': ['false-swipe'],
  },
  fire: {
    burn: ['flame-wheel', 'inferno'],
    recoil: ['flare-blitz'],
  },
  water: {
    'multi-hit': ['water-shuriken'],
    pivot: ['flip-turn'],
    drain: ['bouncy-bubble'],
  },
  electric: {
    paralysis: ['nuzzle'],
    pivot: ['volt-switch'],
    'speed-up': ['aura-wheel'],
  },
  grass: {
    'defense-down': ['grav-apple'],
    drain: ['horn-leech'],
  },
  ice: {
    'multi-hit': ['icicle-spear', 'triple-axel'],
    'stat-reset': ['haze'],
  },
  fighting: {
    flinch: ['upper-hand'],
    'multi-hit': ['arm-thrust'],
  },
  poison: {
    poison: ['poison-gas'],
    'conditional-target-status': ['venoshock'],
    critical: ['poison-tail', 'cross-poison'],
    'status-cure': ['purify'],
  },
  ground: {
    'accuracy-down': ['mud-bomb'],
  },
  flying: {
    flinch: ['air-slash'],
    'multi-hit': ['dual-wingbeat'],
    'status-speed': ['tailwind'],
    'speed-up': ['tailwind'],
  },
  psychic: {
    confusion: ['psybeam'],
    'special-attack-down': ['mist-ball'],
    'conditional-user-stage': ['stored-power'],
    drain: ['dream-eater'],
  },
  bug: {
    poison: ['twineedle'],
    'multi-hit': ['twineedle'],
    drain: ['leech-life'],
    'status-defense': ['silver-wind'],
  },
  rock: {
    'multi-hit': ['rock-blast'],
    'status-speed': ['rock-polish'],
    'speed-up': ['rock-polish'],
  },
  ghost: {
    confusion: ['confuse-ray'],
  },
  dragon: {
    flinch: ['dragon-rush'],
    'status-attack': ['dragon-dance'],
  },
  dark: {
    'conditional-low-hp': ['assurance'],
    flinch: ['quash'],
    'ignore-defense-stages': ['darkest-lariat'],
  },
  steel: {
    'special-defense-down': ['metal-sound'],
    'multi-hit': ['gear-grind'],
    'speed-contest': ['gyro-ball'],
    'speed-up': ['autotomize'],
  },
  fairy: {
    drain: ['draining-kiss'],
    'status-cure': ['sparkly-swirl'],
  },
}

const EXISTING_TM_MOVES = [
  ...NORMAL_TM_MOVES,
  ...FIRE_TM_MOVES,
  ...WATER_TM_MOVES,
  ...ELECTRIC_TM_MOVES,
  ...GRASS_TM_MOVES,
  ...ICE_TM_MOVES,
  ...FIGHTING_TM_MOVES,
  ...POISON_TM_MOVES,
  ...GROUND_TM_MOVES,
  ...FLYING_TM_MOVES,
  ...PSYCHIC_TM_MOVES,
  ...BUG_TM_MOVES,
  ...ROCK_TM_MOVES,
  ...GHOST_TM_MOVES,
  ...DRAGON_TM_MOVES,
  ...DARK_TM_MOVES,
  ...STEEL_TM_MOVES,
  ...FAIRY_TM_MOVES,
]
const EXISTING_TM_BY_ID = new Map(EXISTING_TM_MOVES.map((move) => [move.id, move]))
const FORM_DETAILS_BY_ID = new Map(
  allPokemon.flatMap((species) =>
    species.forms.map((form) => [form.id, { form, species }] as const),
  ),
)
const FORM_TO_SPECIES = new Map(
  allPokemon.flatMap((species) => species.forms.map((form) => [form.id, species.id] as const)),
)
const EVOLUTION_NEIGHBORS = new Map<number, Set<number>>()

for (const [sourceId, evolutions] of Object.entries(EVOLUTIONS)) {
  for (const evolution of evolutions) {
    const sourceSpeciesId = Number(sourceId)
    const targetSpeciesId = evolution.speciesId
    if (!EVOLUTION_NEIGHBORS.has(sourceSpeciesId)) EVOLUTION_NEIGHBORS.set(sourceSpeciesId, new Set())
    if (!EVOLUTION_NEIGHBORS.has(targetSpeciesId)) EVOLUTION_NEIGHBORS.set(targetSpeciesId, new Set())
    EVOLUTION_NEIGHBORS.get(sourceSpeciesId)?.add(targetSpeciesId)
    EVOLUTION_NEIGHBORS.get(targetSpeciesId)?.add(sourceSpeciesId)
  }
}

function compatibleUsersFor(spec: OriginalMoveSpec, effect: OriginalEffect): string[] {
  const compatibleFormIds = new Set(spec.users)
  const analogIds = new Set([
    COMPATIBILITY_CORE_ANALOG_BY_TYPE[spec.type],
    ...(COMPATIBILITY_EFFECT_ANALOGS[spec.type]?.[effect] ?? []),
  ].filter((id): id is string => Boolean(id)))

  for (const analogId of analogIds) {
    const analog = EXISTING_TM_BY_ID.get(analogId)
    const formIds = Array.isArray(analog?.formId)
      ? analog.formId
      : analog?.formId
        ? [analog.formId]
        : []
    for (const formId of formIds) {
      if (FORM_TO_SPECIES.has(formId)) compatibleFormIds.add(formId)
    }
  }

  const familySpeciesIds = new Set<number>()
  const queue = [...compatibleFormIds]
    .map((formId) => FORM_TO_SPECIES.get(formId))
    .filter((speciesId): speciesId is number => speciesId !== undefined)

  while (queue.length) {
    const speciesId = queue.pop()!
    if (familySpeciesIds.has(speciesId)) continue
    familySpeciesIds.add(speciesId)
    for (const neighborId of EVOLUTION_NEIGHBORS.get(speciesId) ?? []) {
      if (!familySpeciesIds.has(neighborId)) queue.push(neighborId)
    }
  }

  for (const species of allPokemon) {
    if (!familySpeciesIds.has(species.id)) continue
    for (const form of species.forms) {
      if (form.types.some((type) => type.toLowerCase() === spec.type)) {
        compatibleFormIds.add(form.id)
      }
    }
  }

  return [...compatibleFormIds]
}

function researchUnlockTargetBst(spec: OriginalMoveSpec, effect: OriginalEffect): number {
  const targets = spec.damage === 0
    ? [0, 405, 460, 479, 405, 420]
    : [0, 405, 465, 510, 502, 525]
  const damage = MOVE_DAMAGE_OVERRIDES[spec.id] ?? spec.damage
  const expectedDamage = effect === 'multi-hit' ? damage * 2.5 : damage
  let target = targets[spec.researchLevel]

  if (damage > 0 && expectedDamage < 0.9) target -= 50
  else if (damage > 0 && expectedDamage < 1.2) target -= 25
  else if (expectedDamage >= 1.8) target += 20

  return target
}

function selectResearcherFormId(
  spec: OriginalMoveSpec,
  effect: OriginalEffect,
  compatibleFormIds: string[],
): string {
  const targetBst = researchUnlockTargetBst(spec, effect)
  const candidates = compatibleFormIds
    .map((formId) => ({ formId, details: FORM_DETAILS_BY_ID.get(formId) }))
    .filter((candidate) =>
      candidate.details?.form.types.some((type) => type.toLowerCase() === spec.type),
    )
    .map(({ formId, details }) => {
      const { form, species } = details!
      const bst = Object.values(form.stats).reduce((total, stat) => total + stat, 0)
      const expectedDamage = effect === 'multi-hit'
        ? (MOVE_DAMAGE_OVERRIDES[spec.id] ?? spec.damage) * 2.5
        : MOVE_DAMAGE_OVERRIDES[spec.id] ?? spec.damage
      const rarityPenalty = species.is_legendary || species.is_mythical
        ? spec.researchLevel <= 2 ? 140 : spec.researchLevel === 3 ? 60 : spec.researchLevel === 4 ? 25 : 0
        : 0
      const weakHighBstPenalty = expectedDamage < 1.2 && bst > 550 ? 100 : 0
      const authoredUserBonus = spec.users.includes(formId) ? -25 : 0
      const specialFormPenalty = /mega|gigantamax/i.test(form.name) ? 35 : form.form === 'base' ? 0 : 4

      return {
        formId,
        score: Math.abs(bst - targetBst)
          + rarityPenalty
          + weakHighBstPenalty
          + authoredUserBonus
          + specialFormPenalty,
      }
    })
    .sort((left, right) => left.score - right.score || left.formId.localeCompare(right.formId))

  return candidates[0]?.formId ?? compatibleFormIds[0] ?? spec.users[0]
}

const RESOLVED_ORIGINAL_SPEED_MOVES = ORIGINAL_SPEED_MOVE_SPECS.map((spec) => {
  const effect = MOVE_EFFECT_OVERRIDES[spec.id] ?? spec.effect
  const compatibleFormIds = compatibleUsersFor(spec, effect)
  return {
    spec,
    effect,
    compatibleFormIds,
    researcherFormId: selectResearcherFormId(spec, effect, compatibleFormIds),
  }
})

export const ORIGINAL_SPEED_TM_MOVES: MoveConfig[] = RESOLVED_ORIGINAL_SPEED_MOVES.map(
  ({ spec, effect, compatibleFormIds }) => {
    const effectiveSpec = { ...spec, effect }
    return {
      id: spec.id,
      name: spec.name,
      description: describeMove(effectiveSpec),
      stance: 'speed',
      damage: MOVE_DAMAGE_OVERRIDES[spec.id] ?? spec.damage,
      level: spec.researchLevel * 10,
      target: 'enemy',
      forcedType: spec.type,
      accuracy: spec.accuracy,
      formId: compatibleFormIds,
      ...effectFields(effect),
    }
  },
)

// Each TM is researched by exactly one compatible Pokémon. Researchers are
// selected by move rank, effect, type, and form BST; no global uniqueness rule
// spreads rewards across unrelated Pokémon.
export const ORIGINAL_SPEED_TM_RESEARCH_REWARDS = RESOLVED_ORIGINAL_SPEED_MOVES.map(
  ({ spec, researcherFormId }) => ({
    formId: researcherFormId,
    level: spec.researchLevel,
    itemId: `tm-${spec.id}`,
  }),
)

export const ORIGINAL_SPEED_TM_BALANCE_AUDIT = RESOLVED_ORIGINAL_SPEED_MOVES.map(
  ({ spec, effect, compatibleFormIds, researcherFormId }) => ({
    id: spec.id,
    type: spec.type,
    effect,
    researchLevel: spec.researchLevel,
    originalDamage: spec.damage,
    finalDamage: MOVE_DAMAGE_OVERRIDES[spec.id] ?? spec.damage,
    hitCount: effect === 'multi-hit' ? { min: 2, max: 3 } : undefined,
    compatibleUserCount: compatibleFormIds.length,
    researcherFormId,
  }),
)
