'use client'

import { Button } from '@/components/ui/button'
import { useState } from 'react'
import type { TaskExitModal } from '@/data/tasks'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { parseText } from '@/utilities/text-parsing'
import { useUser } from '@/context/UserContext'
import { GameInfoModal } from '@/components/game/shared/GameInfoModal'
import { getIcon } from '@/data/user/icons'

interface TaskExitDialogProps {
  data: TaskExitModal | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TaskExitDialog(props: TaskExitDialogProps) {
  const { data, open } = props
  if (data?.prelude?.length && !open) return null
  return <TaskExitDialogContent key={data?.title} {...props} />
}

function TaskExitDialogContent({ data, open, onOpenChange }: TaskExitDialogProps) {
  const { user, gameData } = useUser()
  const trainerName = user?.trainerName || 'Trainer'
  const [preludeIndex, setPreludeIndex] = useState(0)

  if (!data) return null

  const line = data.prelude?.[preludeIndex]
  const rivalIconId = data.dynamicOpponent === 'rival' ? gameData?.rivalTrainer?.icon : undefined
  const displayIcon = (rivalIconId && getIcon(rivalIconId)?.icon) || data.icon
  const iconElement = displayIcon ? (
    <TaskIconDisplay
      icon={displayIcon}
      className="h-20 w-20 text-white md:h-24 md:w-24"
      normalizeVisibleBounds
      outlineVisiblePixels
      priority
    />
  ) : null

  return (
    <GameInfoModal
      open={open}
      onOpenChange={onOpenChange}
      title={parseText(line?.title ?? data.title, trainerName)}
      description={parseText(line?.message ?? data.message, trainerName)}
      icon={iconElement}
      background={data.background}
      resultLayout
      actionButton={
        <Button
          onClick={() => line ? setPreludeIndex((current) => current + 1) : onOpenChange(false)}
          className="h-auto min-h-11 w-full border border-game-charcoal bg-game-charcoal text-center leading-snug whitespace-normal text-game-cream hover:bg-game-charcoal-strong"
        >
          <span className="min-w-0 wrap-anywhere">{line?.buttonText ?? (data.closeButtonText || 'Close')}</span>
        </Button>
      }
    />
  )
}
