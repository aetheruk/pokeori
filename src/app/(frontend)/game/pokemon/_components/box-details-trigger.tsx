'use client'

import { cloneElement, useRef, useState, type ComponentProps, type HTMLAttributes, type ReactElement } from 'react'
import { toast } from 'sonner'
import type { PokemonDetailsDialog } from './pokemon-details-dialog'

type BoxDetailsTriggerProps = Omit<ComponentProps<typeof PokemonDetailsDialog>, 'trigger' | 'activateOnMount'> & {
  trigger: ReactElement<HTMLAttributes<HTMLElement>>
}

/** The grid can render a simple interactive tile without downloading the inspector. */
export function BoxDetailsTrigger({ trigger, ...props }: BoxDetailsTriggerProps) {
  const pending = useRef(false)
  const [loading, setLoading] = useState(false)
  const [Inspector, setInspector] = useState<typeof PokemonDetailsDialog | null>(null)
  if (Inspector) return <Inspector {...props} trigger={trigger} activateOnMount />

  return cloneElement(trigger, {
    'aria-busy': loading || undefined,
    className: loading ? `${trigger.props.className ?? ''} opacity-70` : trigger.props.className,
    onClick: (event) => {
      if (pending.current) return
      trigger.props.onClick?.(event)
      if (event.defaultPrevented) return
      pending.current = true
      setLoading(true)
      void import('./pokemon-details-dialog')
        .then(({ PokemonDetailsDialog: dialog }) => setInspector(() => dialog))
        .catch(() => toast.error('Couldn’t open Pokémon details. Tap again to retry.'))
        .finally(() => {
          pending.current = false
          setLoading(false)
        })
    },
  })
}
