'use client'

import { useState } from 'react'
import { TaskEnterDialog } from '@/components/game/task-enter-dialog'
import { TaskExitDialog } from '@/components/game/task-exit-dialog'
import { UserProvider } from '@/context/UserContext'
import { cherrygroveCityTasks } from '@/data/tasks/entries/cherrygrove-city'
import type { TaskExitModal } from '@/data/tasks'
import type { RequirementData } from '@/utilities/requirements'

const task = cherrygroveCityTasks.find(({ id }) => id === 'cherrygrove-traveling-salesman')!
const exit: TaskExitModal = {
  title: 'Conversation complete',
  message: 'I have everything I need.',
  closeButtonText: 'Thanks for showing me the Apricorn Box. I’ll stick with my backpack.',
}

export function TaskDialogueFixture() {
  const [view, setView] = useState<'enter' | 'exit' | null>('enter')

  return (
    <UserProvider initialUser={null} initialGameData={{ user: null } as unknown as RequirementData}>
      <TaskEnterDialog
        taskId={task.id}
        steps={task.enterModal ?? []}
        open={view === 'enter'}
        onOpenChange={(open) => !open && setView(null)}
        onSuccess={() => setView('exit')}
        onFail={() => setView(null)}
      />
      <TaskExitDialog
        data={exit}
        open={view === 'exit'}
        onOpenChange={(open) => !open && setView(null)}
      />
    </UserProvider>
  )
}
