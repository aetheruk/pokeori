import type { PokemonTypeName } from '@/data/items/types'

export type KantoGymChronicleKey =
  | 'brock'
  | 'misty'
  | 'surge'
  | 'erika'
  | 'koga'
  | 'sabrina'
  | 'blaine'
  | 'giovanni'

export interface KantoGymChronicleDefinition {
  key: KantoGymChronicleKey
  leaderName: string
  badgeItemId: string
  badgeName: string
  markerId: string
  expeditionId: string
  title: string
  hook: string
  closing: string
  playerTitle: string
  trainerIconId: string
  trainerSprite: string
  background: string
  energyType: PokemonTypeName
  energyAmount: number
  channelerMinLevel: number
  explorerXp: number
}

export const KANTO_GYM_CHRONICLES = [
  {
    key: 'brock', leaderName: 'Brock', badgeItemId: 'badge-kanto-boulder', badgeName: 'Boulder Badge',
    markerId: 'boulder-badge-memory-revealed', expeditionId: 'brock-boulder-badge-chronicle',
    title: 'The Empty Chair', playerTitle: "Pewter's Eldest Son", trainerIconId: 'gym-kanto-brock',
    hook: 'Flint’s been gone a week. Brock’s getting the kids ready for school and trying to keep Pewter Gym open.',
    closing: 'Back in Pewter, somebody else is making breakfast.',
    trainerSprite: '/sprites/trainers/gym/kanto/brock.avif', background: '/backgrounds/chronicle-brock-family-kitchen.avif',
    energyType: 'rock', energyAmount: 49, channelerMinLevel: 5, explorerXp: 3000,
  },
  {
    key: 'misty', leaderName: 'Misty', badgeItemId: 'badge-kanto-cascade', badgeName: 'Cascade Badge',
    markerId: 'cascade-badge-memory-revealed', expeditionId: 'misty-cascade-badge-chronicle',
    title: 'Out of Step', playerTitle: "Cerulean's Youngest Sister", trainerIconId: 'gym-kanto-misty',
    hook: 'Misty needs the pool for League matches. Daisy needs her for the sponsors’ preview. Then Misty hears a cry from the canal.',
    closing: 'The Gym opens for challengers at noon. This morning, Misty’s back at rehearsal.',
    trainerSprite: '/sprites/trainers/gym/kanto/misty.avif', background: '/backgrounds/chronicle-misty-water-theater.avif',
    energyType: 'water', energyAmount: 86, channelerMinLevel: 10, explorerXp: 3000,
  },
  {
    key: 'surge', leaderName: 'Lt. Surge', badgeItemId: 'badge-kanto-thunder', badgeName: 'Thunder Badge',
    markerId: 'thunder-badge-memory-revealed', expeditionId: 'surge-thunder-badge-chronicle',
    title: 'After the Thunder', playerTitle: 'Vermilion Veteran', trainerIconId: 'gym-kanto-ltsurge',
    hook: 'Surge promised Nurse Hana a place for her patients when the harbour floods. The first storm tests whether he can keep that promise.',
    closing: 'The last patient has gone home. For once, Surge takes a seat.',
    trainerSprite: '/sprites/trainers/gym/kanto/ltsurge.avif', background: '/backgrounds/chronicle-surge-blackout-streets.avif',
    energyType: 'electric', energyAmount: 70, channelerMinLevel: 15, explorerXp: 3000,
  },
  {
    key: 'erika', leaderName: 'Erika', badgeItemId: 'badge-kanto-rainbow', badgeName: 'Rainbow Badge',
    markerId: 'rainbow-badge-memory-revealed', expeditionId: 'erika-rainbow-badge-chronicle',
    title: 'The Unspoken Bloom', playerTitle: "Celadon's Dutiful Daughter", trainerIconId: 'gym-kanto-erika',
    hook: 'Sumi made the fragrance. Erika put her name on the label. The printed programme credits the house.',
    closing: 'The original label is still in the specimen drawer.',
    trainerSprite: '/sprites/trainers/gym/kanto/erika.avif', background: '/backgrounds/chronicle-erika-flower-exhibition.avif',
    energyType: 'grass', energyAmount: 44, channelerMinLevel: 20, explorerXp: 3000,
  },
  {
    key: 'koga', leaderName: 'Koga', badgeItemId: 'badge-kanto-soul', badgeName: 'Soul Badge',
    markerId: 'soul-badge-memory-revealed', expeditionId: 'koga-soul-badge-chronicle',
    title: 'The Unwritten Path', playerTitle: 'Fuchsia Gym Leader', trainerIconId: 'gym-kanto-koga',
    hook: 'Ren has already written Koga’s name on the succession form. Then a sealed case goes missing from the apothecary.',
    closing: 'The courtyard is dry again. The chalk is on the wall.',
    trainerSprite: '/sprites/trainers/gym/kanto/koga.avif', background: '/backgrounds/chronicle-koga-training-courtyard.avif',
    energyType: 'poison', energyAmount: 34, channelerMinLevel: 25, explorerXp: 3000,
  },
  {
    key: 'sabrina', leaderName: 'Sabrina', badgeItemId: 'badge-kanto-marsh', badgeName: 'Marsh Badge',
    markerId: 'marsh-badge-memory-revealed', expeditionId: 'sabrina-marsh-badge-chronicle',
    title: 'The Quiet Room', playerTitle: 'The Girl Who Heard Everything', trainerIconId: 'gym-kanto-sabrina',
    hook: 'Sabrina can hear a thought before anyone says it. A researcher offers her a quieter room and a key she won’t get to keep.',
    closing: 'There is no lock on the door at Saffron Gym.',
    trainerSprite: '/sprites/trainers/gym/kanto/sabrina.avif', background: '/backgrounds/chronicle-sabrina-quiet-mindscape.avif',
    energyType: 'psychic', energyAmount: 64, channelerMinLevel: 30, explorerXp: 3000,
  },
  {
    key: 'blaine', leaderName: 'Blaine', badgeItemId: 'badge-kanto-volcano', badgeName: 'Volcano Badge',
    markerId: 'volcano-badge-memory-revealed', expeditionId: 'blaine-volcano-badge-chronicle',
    title: 'The Last Question', playerTitle: 'Cinnabar Researcher', trainerIconId: 'gym-kanto-blaine',
    hook: 'Cinnabar’s recovery chamber is ahead of schedule. Blaine thinks one more reading is worth keeping it running.',
    closing: 'The chamber is off. This time, the time is in the log.',
    trainerSprite: '/sprites/trainers/gym/kanto/blaine.avif', background: '/backgrounds/chronicle-blaine-abandoned-quiz-room.avif',
    energyType: 'fire', energyAmount: 43, channelerMinLevel: 35, explorerXp: 3000,
  },
  {
    key: 'giovanni', leaderName: 'Giovanni', badgeItemId: 'badge-kanto-earth', badgeName: 'Earth Badge',
    markerId: 'earth-badge-memory-revealed', expeditionId: 'giovanni-earth-badge-chronicle',
    title: 'Dinner at Eight', playerTitle: 'Rocket Boss', trainerIconId: 'gym-kanto-giovanni',
    hook: 'Viridian needs its western road open. Silver needs one seat filled by seven. Giovanni has promised both.',
    closing: 'The trophy Silver earned is on his shelf. The other one is still in its box.',
    trainerSprite: '/sprites/trainers/gym/kanto/giovanni.avif', background: '/backgrounds/chronicle-giovanni-family-dining-room.avif',
    energyType: 'ground', energyAmount: 91, channelerMinLevel: 40, explorerXp: 3000,
  },
] as const satisfies readonly KantoGymChronicleDefinition[]

export const KANTO_GYM_CHRONICLE_BY_KEY = new Map(
  KANTO_GYM_CHRONICLES.map((chronicle) => [chronicle.key, chronicle]),
)
