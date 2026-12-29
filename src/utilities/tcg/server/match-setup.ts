import 'server-only'
import { type TcgBattleGameConfig } from '@/data/games'
import {
  TCG_BATTLE_FORMATS,
  type TcgBattleCardState,
  type TcgBattleSide,
  type TcgBattleTrainerCard,
} from '@/utilities/tcg/tcg-battle'
import { normalizeTcgBattleAbilityCardName } from './card-events'

export function getTcgBattleTrainerCards(
  user: any,
  encounter: TcgBattleGameConfig,
): { playerTrainer: TcgBattleTrainerCard; enemyTrainer: TcgBattleTrainerCard } {
  const formatLabel = TCG_BATTLE_FORMATS.standard.label
  return {
    playerTrainer: {
      name: user?.trainerName || 'Player',
      icon: user?.icon,
      banner: user?.banner,
      title: user?.title,
    },
    enemyTrainer: {
      name: encounter.name,
      icon:
        'opponentTrainerIcon' in encounter.settings
          ? encounter.settings.opponentTrainerIcon || 'ditto'
          : 'ditto',
      banner: '/backgrounds/tcg.avif',
      title: `${formatLabel} TCG Battle`,
    },
  }
}

export function getTcgBattleOvereagerStartingSide(
  playerFront: TcgBattleCardState[],
  opponentFront: TcgBattleCardState[],
): TcgBattleSide | undefined {
  const hasOvereager = (cards: TcgBattleCardState[]) => cards.some((card) =>
    card.currentHp > 0 && normalizeTcgBattleAbilityCardName(card.name) === 'sableye' &&
    (card.abilities || []).some((ability) => ability.text.replace(/[’]/g, "'").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').trim() === 'if sableye is your active pokemon at the beginning of the game, you go first. (if each player\'s active pokemon has the overeager poke-body, this power does nothing.)'),
  )
  const playerHasOvereager = hasOvereager(playerFront)
  const opponentHasOvereager = hasOvereager(opponentFront)
  if (playerHasOvereager === opponentHasOvereager) return undefined
  return playerHasOvereager ? 'player' : 'opponent'
}
