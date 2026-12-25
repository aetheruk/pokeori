import Image from 'next/image'
import { getTcgEnergySymbol } from '@/utilities/tcg/energy-symbols'

/** Defence uses the same universal resource symbol as the TCG. */
export function DefenceEnergyIcon({ size = 16 }: { size?: number }) {
  return (
    <Image
      src={getTcgEnergySymbol('Colorless')}
      alt=""
      aria-hidden
      width={size}
      height={size}
      unoptimized
      className="shrink-0 rounded-full ring-1 ring-game-border-strong"
      style={{ width: size, height: size }}
      draggable={false}
    />
  )
}
