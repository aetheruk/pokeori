import {
  KANTO_GYM_CHRONICLES,
  type KantoGymChronicleKey,
} from '@/data/gym-leader-chronicles'
import type { TrainerClassId } from '@/data/trainers'
import type { BattleAiProfileId, BattleConfig, BattleEnemy } from '../../types'

interface ChronicleBattleDefinition {
  id: string
  name: string
  description: string
  trainerClassId?: TrainerClassId
  trainerName?: string
  icon: BattleConfig['icon']
  background: string
  enemyTeam: BattleEnemy[]
  winMessage?: string
  loseMessage?: string
  wild?: boolean
  maxPokemon?: number
  aiProfile?: BattleAiProfileId
}

const definitions: Record<KantoGymChronicleKey, ChronicleBattleDefinition[]> = {
  brock: [
    {
      id: 'first-challenger', name: "Taro's Practice Match", description: "Take on Taro and Mankey inside the east practice strip. Mara has the whistle.",
      winMessage: "He came back on the first call. You saw that, right?",
      loseMessage: "Mankey! Here! Sorry, are we still inside the rope?",
      trainerClassId: 'youngster', trainerName: 'Taro', icon: { type: 'trainer', id: 'youngster' }, background: '/backgrounds/chronicle-brock-neglected-gym.avif',
      enemyTeam: [
        { speciesId: 56, formId: '56', level: 13, aiMoves: ['low-kick', 'karate-chop', 'leer'] },
        { speciesId: 74, formId: '74', level: 14, aiMoves: ['rock-throw', 'defense-curl', 'harden'] },
      ],
    },
    {
      id: 'league-examiner', name: "Mara's League Examination", description: "Face Mara's team on Pewter's repaired floor.",
      winMessage: "Good match, Brock. Call your team back and come over when you're ready.",
      loseMessage: "Give your team a minute, Brock. Let me know when you're ready to try again.",
      trainerClassId: 'chronicle-mara', trainerName: 'Mara', icon: { type: 'trainer', id: 'chronicle-mara' }, background: '/backgrounds/chronicle-brock-neglected-gym.avif', aiProfile: 'boss',
      enemyTeam: [
        { speciesId: 111, formId: '111', level: 15, aiMoves: ['horn-attack', 'stomp', 'tail-whip'] },
        { speciesId: 37, formId: '37', level: 15, aiMoves: ['ember', 'quick-attack', 'confuse-ray'] },
        { speciesId: 67, formId: '67', level: 15, aiMoves: ['karate-chop', 'low-kick', 'focus-energy'] },
      ],
    },
  ],
  misty: [
    {
      id: 'service-gyarados', name: "Gyarados in the Narrows", description: "Keep Gyarados out in the narrows while Lily cuts Horsea free.",
      icon: { type: 'pokemon', id: '130' }, background: '/backgrounds/chronicle-misty-cerulean-cape.avif', wild: true, maxPokemon: 3, aiProfile: 'advanced',
      enemyTeam: [{ speciesId: 130, formId: '130', level: 20, aiMoves: ['bite', 'dragon-rage', 'leer'] }],
    },
    {
      id: 'daisys-challenge', name: "Daisy's League Trial", description: "Face Daisy in Misty’s League trial at the Cerulean pool.",
      winMessage: "You got me. Violet, did you see what she did with Starmie?",
      loseMessage: "You took the middle as soon as I backed off. Think about why I gave it to you.",
      trainerClassId: 'chronicle-daisy', trainerName: 'Daisy', icon: { type: 'trainer', id: 'chronicle-daisy' }, background: '/backgrounds/chronicle-misty-water-theater.avif', aiProfile: 'boss',
      enemyTeam: [
        { speciesId: 118, formId: '118', level: 21, aiMoves: ['water-gun', 'horn-attack', 'supersonic'] },
        { speciesId: 86, formId: '86', level: 22, aiMoves: ['headbutt', 'aurora-beam', 'growl'] },
        { speciesId: 87, formId: '87', level: 23, aiMoves: ['aurora-beam', 'headbutt', 'rest'] },
      ],
    },
  ],
  surge: [
    {
      id: 'makos-drill', name: "Mako's Shelter Drill", description: "Battle Mako while Hana times the shelter’s mock power cut.",
      winMessage: "That’s the match. Hana, is the ward light back on?",
      loseMessage: "We can go again, but let’s give Hana time to finish her drill.",
      trainerClassId: 'chronicle-mako', trainerName: 'Mako', icon: { type: 'trainer', id: 'chronicle-mako' }, background: '/backgrounds/chronicle-surge-gym-shelter.avif', aiProfile: 'advanced',
      enemyTeam: [
        { speciesId: 81, formId: '81', level: 27, aiMoves: ['thunder-shock', 'thunder-wave', 'sonic-boom'] },
        { speciesId: 100, formId: '100', level: 28, aiMoves: ['spark', 'screech', 'swift'] },
      ],
    },
    {
      id: 'substation-magneton', name: "Magneton on the Landing", description: "Draw Magneton away from the panel so Mako can reach the cutoff.",
      icon: { type: 'pokemon', id: '82' }, background: '/backgrounds/chronicle-surge-blackout-streets.avif', wild: true, maxPokemon: 3, aiProfile: 'advanced',
      enemyTeam: [{ speciesId: 82, formId: '82', level: 31, aiMoves: ['spark', 'thunder-wave', 'swift', 'supersonic'] }],
    },
    {
      id: 'league-assessment', name: "Vermilion League Assessment", description: "The shelter has passed its drill. Face the League steward for the Gym’s permanent licence.",
      winMessage: "That’s a pass, Lieutenant. Let’s get the licence signed before Hana needs the floor back.",
      loseMessage: "I’ll keep the floor clear. Tell me when you’re ready to go again.",
      trainerClassId: 'chronicle-steward', trainerName: 'League Steward', icon: { type: 'trainer', id: 'chronicle-steward' }, background: '/backgrounds/chronicle-surge-gym-shelter.avif', maxPokemon: 4, aiProfile: 'boss',
      enemyTeam: [
        { speciesId: 53, formId: '53', level: 30, aiMoves: ['pay-day', 'bite', 'growl'] },
        { speciesId: 85, formId: '85', level: 31, aiMoves: ['drill-peck', 'fury-attack', 'growl'] },
        { speciesId: 65, formId: '65', level: 32, aiMoves: ['confusion', 'disable', 'reflect'] },
      ],
    },
  ],
  erika: [
    {
      id: 'exhibition-rival', name: "Celia's Exhibition Challenge", description: "Battle Celia in the exhibition ring while the League watches from the stands.",
      winMessage: "You've got the match. I'll pick up the pots on this side.",
      loseMessage: "Take a minute if you need one. They're all going to watch either way.",
      trainerClassId: 'chronicle-celia', trainerName: 'Celia', icon: { type: 'trainer', id: 'chronicle-celia' }, background: '/backgrounds/chronicle-erika-flower-exhibition.avif', maxPokemon: 3, aiProfile: 'advanced',
      enemyTeam: [
        { speciesId: 70, formId: '70', level: 29, aiMoves: ['acid', 'sleep-powder', 'vine-whip'] },
        { speciesId: 46, formId: '46', level: 18, aiMoves: ['leech-life', 'stun-spore', 'slash'] },
        { speciesId: 35, formId: '35', level: 30, aiMoves: ['sing', 'double-slap', 'metronome'] },
      ],
    },
    {
      id: 'league-steward', name: "The Rainbow Assessment", description: "Battle the League steward for the Celadon Gym licence.",
      winMessage: "The battle requirement is met. I still need both signatures on the attachment.",
      loseMessage: "We can keep the attachment with your application while you prepare for another match.",
      trainerClassId: 'chronicle-steward', trainerName: 'Exhibition Steward', icon: { type: 'trainer', id: 'chronicle-steward' }, background: '/backgrounds/chronicle-erika-greenhouse.avif', maxPokemon: 4, aiProfile: 'boss',
      enemyTeam: [
        { speciesId: 53, formId: '53', level: 29, aiMoves: ['pay-day', 'bite', 'growl'] },
        { speciesId: 76, formId: '76', level: 30, aiMoves: ['rock-throw', 'defense-curl', 'headbutt'] },
        { speciesId: 65, formId: '65', level: 30, aiMoves: ['confusion', 'disable', 'reflect'] },
      ],
    },
  ],
  koga: [
    {
      id: 'decoy-thief', name: "Jiro at the Bell Tower", description: "Jiro has the empty case and won’t let Koga leave. Find out who put him up to it.",
      winMessage: "All right. Stop. I'll tell you who gave me the case.",
      loseMessage: "I’m sorry. I can’t let you go yet.",
      trainerClassId: 'super-nerd', trainerName: 'Jiro', icon: { type: 'trainer', id: 'super-nerd' }, background: '/backgrounds/chronicle-koga-fuchsia-rooftops.avif', maxPokemon: 3, aiProfile: 'advanced',
      enemyTeam: [{ speciesId: 88, formId: '88', level: 30, aiMoves: ['sludge', 'acid-armor', 'disable'] }, { speciesId: 42, formId: '42', level: 28, aiMoves: ['wing-attack', 'confuse-ray', 'bite'] }],
    },
    {
      id: 'tunnel-culprit', name: "Janine's Second Run", description: "With the students out, test Janine's chalk route against her team.",
      winMessage: "You got through. I nearly had you in the gutter.",
      loseMessage: "Same flags, Dad. Try the other side of the wall this time.",
      trainerClassId: 'chronicle-janine', trainerName: 'Janine', icon: { type: 'trainer', id: 'chronicle-janine' }, background: '/backgrounds/chronicle-koga-training-courtyard.avif', maxPokemon: 3, aiProfile: 'advanced',
      // This encounter is a mid-route poison mirror match, not the Chronicle
      // finale. Keep the poison identity, but remove the high-damage Bite /
      // accuracy-stall pairing that made the fixed memory team depend almost
      // entirely on Venonat's Psychic moves.
      enemyTeam: [{ speciesId: 24, formId: '24', level: 30, aiMoves: ['glare', 'acid', 'poison-sting'] }, { speciesId: 110, formId: '110', level: 30, aiMoves: ['sludge', 'acid', 'smog'] }],
    },
    {
      id: 'ren-succession', name: "The Fuchsia Assessment", description: "Face Master Ren while the League assesses Koga’s application to run Fuchsia Gym.",
      winMessage: "I didn't show you that exit. Leave the marker where it is.",
      loseMessage: "You're watching my feet. Watch where they're going.",
      trainerClassId: 'chronicle-ren', trainerName: 'Master Ren', icon: { type: 'trainer', id: 'chronicle-ren' }, background: '/backgrounds/chronicle-koga-training-courtyard.avif', maxPokemon: 4, aiProfile: 'boss',
      enemyTeam: [{ speciesId: 49, formId: '49', level: 33, aiMoves: ['psybeam', 'stun-spore', 'supersonic'] }, { speciesId: 89, formId: '89', level: 34, aiMoves: ['sludge', 'acid-armor', 'disable'] }, { speciesId: 110, formId: '110', level: 35, aiMoves: ['sludge', 'smokescreen', 'smog'] }],
    },
  ],
  sabrina: [
    {
      id: 'unstable-porygon', name: "Porygon at the Near Terminal", description: "Keep Porygon away from the cable until Orla can shut off the far receiver.",
      icon: { type: 'pokemon', id: '137' }, background: '/backgrounds/chronicle-sabrina-teleport-lab.avif', wild: true, maxPokemon: 3, aiProfile: 'advanced',
      enemyTeam: [{ speciesId: 137, formId: '137', level: 38, aiMoves: ['psybeam', 'recover', 'swift', 'agility'] }],
    },
    {
      id: 'koichis-focus-test', name: "Koichi's Practice Match", description: "Take on Koichi in the dojo with the agreed stop signal.",
      winMessage: "That'll do. Do you want the door open or shut for a minute?",
      loseMessage: "Hands down. Want another round, or are we done for today?",
      trainerClassId: 'chronicle-koichi', trainerName: 'Koichi', icon: { type: 'trainer', id: 'chronicle-koichi' }, background: '/backgrounds/gym-fighting.avif', maxPokemon: 3, aiProfile: 'boss',
      enemyTeam: [{ speciesId: 106, formId: '106', level: 38, aiMoves: ['rolling-kick', 'jump-kick', 'focus-energy'] }, { speciesId: 107, formId: '107', level: 38, aiMoves: ['comet-punch', 'mega-punch', 'agility'] }, { speciesId: 68, formId: '68', level: 39, aiMoves: ['karate-chop', 'submission', 'leer'] }],
    },
  ],
  blaine: [
    {
      id: 'orins-demonstration', name: "Orin's Regulator Test", description: "Spar with Orin to put a load on the new regulator. Nami is taking readings.",
      winMessage: "Got the readings. Nami, did it jump on your meter too?",
      loseMessage: "I can use that run. I'd still like a second one if you have time.",
      trainerClassId: 'chronicle-orin', trainerName: 'Orin', icon: { type: 'trainer', id: 'chronicle-orin' }, background: '/backgrounds/chronicle-blaine-cinnabar-lab.avif', aiProfile: 'advanced',
      enemyTeam: [{ speciesId: 82, formId: '82', level: 40, aiMoves: ['spark', 'thunder-wave', 'supersonic'] }, { speciesId: 101, formId: '101', level: 41, aiMoves: ['self-destruct', 'swift', 'screech'] }],
    },
    {
      id: 'escaped-magmar', name: "Magmar in the Closed Wing", description: "Hold Magmar back from the wreckage until Fuji can get the recovery crew in.",
      icon: { type: 'pokemon', id: '126' }, background: '/backgrounds/chronicle-blaine-cinnabar-lab.avif', wild: true, maxPokemon: 3, aiProfile: 'boss',
      enemyTeam: [{ speciesId: 126, formId: '126', level: 44, aiMoves: ['fire-punch', 'smokescreen', 'confuse-ray', 'fire-spin'] }],
    },
    {
      id: 'league-assessment', name: "The Cinnabar Assessment", description: "Face the League examiner on the Gym floor. Orin is at the stop switch.",
      winMessage: "That's the battle portion. Orin, stay where you are. I need to check the cutoff.",
      loseMessage: "We'll stop here. Orin, show me how you reset the floor.",
      trainerClassId: 'chronicle-steward', trainerName: 'League Examiner', icon: { type: 'trainer', id: 'chronicle-steward' }, background: '/backgrounds/chronicle-blaine-abandoned-quiz-room.avif', maxPokemon: 4, aiProfile: 'boss',
      enemyTeam: [{ speciesId: 53, formId: '53', level: 43, aiMoves: ['pay-day', 'bite', 'growl'] }, { speciesId: 71, formId: '71', level: 44, aiMoves: ['acid', 'sleep-powder', 'vine-whip'] }, { speciesId: 65, formId: '65', level: 45, aiMoves: ['confusion', 'disable', 'reflect'] }],
    },
  ],
  giovanni: [
    {
      id: 'relief-raiders', name: "Cato's Western Toll", description: "Get Cato's crew away from the barrier so the last lorry can pass.",
      winMessage: "Fine. The road's yours. You can pay for the tyres.",
      loseMessage: "Fourth lorry stays on this side. Tell your office I waited.",
      trainerClassId: 'gamer', trainerName: 'Cato', icon: { type: 'trainer', id: 'gamer' }, background: '/backgrounds/gym-ground.avif', maxPokemon: 4, aiProfile: 'boss',
      enemyTeam: [{ speciesId: 20, formId: '20', level: 43, aiMoves: ['hyper-fang', 'quick-attack', 'focus-energy'] }, { speciesId: 24, formId: '24', level: 44, aiMoves: ['glare', 'acid', 'bite'] }, { speciesId: 57, formId: '57', level: 45, aiMoves: ['karate-chop', 'focus-energy', 'fury-swipes'] }],
    },
    {
      id: 'league-assessment', name: "Hadrian's League Assessment", description: "Face Hadrian for the Viridian licence. The complaints form still needs a second name.",
      winMessage: "You pass the match. I'm leaving the second page on your desk.",
      loseMessage: "Think it over. I'll be here when you're ready to try again.",
      trainerClassId: 'chronicle-hadrian', trainerName: 'Hadrian', icon: { type: 'trainer', id: 'chronicle-hadrian' }, background: '/backgrounds/chronicle-giovanni-viridian-office.avif', maxPokemon: 4, aiProfile: 'boss',
      enemyTeam: [{ speciesId: 67, formId: '67', level: 45, aiMoves: ['karate-chop', 'low-kick', 'focus-energy'] }, { speciesId: 57, formId: '57', level: 46, aiMoves: ['karate-chop', 'focus-energy', 'fury-swipes'] }, { speciesId: 112, formId: '112', level: 47, aiMoves: ['horn-drill', 'stomp', 'tail-whip'] }, { speciesId: 65, formId: '65', level: 47, aiMoves: ['psybeam', 'recover', 'reflect'] }],
    },
  ],
}

const telegraphChance: Record<KantoGymChronicleKey, number> = {
  brock: 70, misty: 60, surge: 55, erika: 50, koga: 30, sabrina: 35, blaine: 25, giovanni: 20,
}

export const gymLeaderChronicleBattles: BattleConfig[] = KANTO_GYM_CHRONICLES.flatMap(
  (chronicle) => definitions[chronicle.key].map((battle) => ({
    id: `chronicle-v2-${chronicle.key}-${battle.id}`,
    name: battle.name,
    description: battle.description,
    category: 'Secret',
    subCategory: `${chronicle.leaderName} Chronicle`,
    trainerClassId: battle.trainerClassId,
    trainerName: battle.trainerName,
    winMessage: battle.winMessage,
    loseMessage: battle.loseMessage,
    icon: battle.icon,
    background: battle.background,
    requirements: [{ type: 'task_completed', targetId: chronicle.markerId }],
    enemyTeam: battle.enemyTeam,
    rewards: [],
    maxPokemon: battle.maxPokemon ?? Math.min(4, Math.max(1, battle.enemyTeam.length)),
    levelCap: Math.max(...battle.enemyTeam.map((enemy) => typeof enemy.level === 'number' ? enemy.level + 3 : enemy.level.max + 3)),
    isWildBattle: battle.wild,
    aiProfile: battle.aiProfile ?? 'trainer',
    disableRewards: true,
    disableLossPayout: true,
    enemyAttackTelegraphChance: telegraphChance[chronicle.key],
  })),
)
