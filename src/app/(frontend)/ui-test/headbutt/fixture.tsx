'use client'

import { useState } from 'react'
import { HeadbuttScene } from '@/app/(frontend)/game/research/encounter/headbutt-scene'

export function HeadbuttFixture() {
  const [shaking, setShaking] = useState(false)

  return (
    <main className="relative h-dvh">
      <HeadbuttScene background="/backgrounds/grassy-route.avif" shaking={shaking} />
      <button className="absolute inset-x-4 bottom-4 bg-white p-3" onClick={() => setShaking(!shaking)}>
        Toggle tree cue
      </button>
    </main>
  )
}
