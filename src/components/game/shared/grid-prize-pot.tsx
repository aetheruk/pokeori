import Image from 'next/image'
import { CurrencySprite } from '@/components/ui/currency-sprite'
import { getSkill } from '@/data/skills/definitions'

interface GridPrizePotProps {
  money: number
  trainerXp: number
  hasTrainerXp: boolean
}

const trainerIcon = getSkill('battling')?.iconId || 'trainer-v2.png'

export function GridPrizePot({
  money,
  trainerXp,
  hasTrainerXp,
}: GridPrizePotProps) {
  return (
    <span
      className="inline-flex items-center gap-2 whitespace-nowrap tabular-nums"
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">Prize pot:</span>
      <span className="inline-flex items-center gap-1">
        <CurrencySprite
          currencyId="pokedollars"
          alt="PokéDollars"
          width={16}
          height={16}
          className="size-4 shrink-0 object-contain"
        />
        <span>{money.toLocaleString('en-GB')}</span>
      </span>
      {hasTrainerXp && (
        <span className="inline-flex items-center gap-1">
          <Image
            src={`/fallback/skills/${trainerIcon}`}
            alt="Trainer XP"
            width={16}
            height={16}
            className="size-4 shrink-0 object-contain"
          />
          <span>{trainerXp.toLocaleString('en-GB')}</span>
        </span>
      )}
    </span>
  )
}
