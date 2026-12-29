'use client'

import { createContext, lazy, Suspense, useContext } from 'react'
import type { GridPlayerAppearance } from '@/utilities/trainer-gender'
import { PlayerFrame } from './player-frame'

export type NavigationAvatar = {
  icon: string | null
  gender: string | null
  appearance: GridPlayerAppearance
}

export const NavigationAvatarContext = createContext<NavigationAvatar | undefined>(undefined)

// Only resolve the full client sprite registry after a profile change or
// when the server could not seed this session.
const UpdatedSprite = lazy(() => import('./grid-player-sprite').then(
  ({ GridPlayerSprite }) => ({ default: GridPlayerSprite }),
))

export function TrainerPreview({ gender, iconId, className }: {
  gender?: string | null
  iconId?: string | null
  className: string
}) {
  const avatar = useContext(NavigationAvatarContext)
  const seeded = avatar && <PlayerFrame appearance={avatar.appearance} className={className} />
  if (avatar && avatar.icon === (iconId ?? null) && avatar.gender === (gender ?? null)) return seeded
  return (
    <Suspense fallback={seeded ?? null}>
      <UpdatedSprite gender={gender} iconId={iconId} className={className} />
    </Suspense>
  )
}
