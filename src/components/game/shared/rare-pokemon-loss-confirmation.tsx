'use client'

import { useRef, useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { selectionNeedsRarePokemonWarning } from '@/utilities/pokemon/permanent-loss'

export function useRarePokemonLossConfirmation() {
  const [isOpen, setIsOpen] = useState(false)
  const pending = useRef<(() => void) | null>(null)
  const trigger = useRef<HTMLElement | null>(null)

  const confirmPermanentLoss = (
    selectedIds: Parameters<typeof selectionNeedsRarePokemonWarning>[0],
    pokemon: Parameters<typeof selectionNeedsRarePokemonWarning>[1],
    proceed: () => void,
  ) => {
    if (pending.current) return
    if (!selectionNeedsRarePokemonWarning(selectedIds, pokemon)) {
      proceed()
      return
    }
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    pending.current = proceed
    setIsOpen(true)
  }

  const warning = (
    <AlertDialog open={isOpen} onOpenChange={(open) => {
      if (!open) {
        pending.current = null
        setIsOpen(false)
      }
    }}>
      <AlertDialogContent
        className="z-[150]"
        overlayClassName="z-[149]"
        onCloseAutoFocus={(event) => {
          if (trigger.current?.isConnected) {
            event.preventDefault()
            trigger.current.focus()
          }
          trigger.current = null
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>You are about to lose a rare Pokémon</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to continue? This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-game-danger text-white hover:bg-game-danger/90"
            onClick={() => {
              const proceed = pending.current
              pending.current = null
              proceed?.()
            }}
          >
            Continue
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )

  return { confirmPermanentLoss, rarePokemonLossWarning: warning }
}
