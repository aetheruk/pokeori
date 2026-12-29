'use client'

import { Vortex } from '@/components/ui/vortex'
import { useReducedMotion } from 'framer-motion'

export function EvolutionBackdrop() {
  const reducedMotion = useReducedMotion()

  return (
    <div className="pointer-events-none absolute inset-0 z-0 bg-black" aria-hidden="true">
      {!reducedMotion && (
        <Vortex
          backgroundColor="black"
          rangeY={800}
          particleCount={500}
          baseHue={170}
          baseSpeed={0.5}
          rangeSpeed={2}
          containerClassName="w-full h-full"
        />
      )}
    </div>
  )
}
