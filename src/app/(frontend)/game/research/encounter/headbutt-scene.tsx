import Image from 'next/image'
import { cn } from '@/lib/utils'
import styles from './headbutt-scene.module.css'

export function HeadbuttScene({ background, shaking }: { background?: string; shaking: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <Image
        src={background || '/backgrounds/grassy-route.avif'}
        alt=""
        fill
        unoptimized
        className="object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/65" />
      <div className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2">
        <Image
          src="/sprites/headbutt-tree.svg"
          loading="eager"
          alt=""
          width={192}
          height={192}
          unoptimized
          className={cn(
            'h-[min(34dvh,12rem)] w-[min(34dvh,12rem)] object-contain pixelated drop-shadow-xl',
            shaking && styles.ready,
          )}
        />
      </div>
      <div className="sr-only" role="status">
        {shaking ? 'The tree is shaking. Headbutt now.' : ''}
      </div>
    </div>
  )
}
