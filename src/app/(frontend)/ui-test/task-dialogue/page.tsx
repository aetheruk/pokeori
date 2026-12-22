import { notFound } from 'next/navigation'
export default async function TaskDialogueTestPage() {
  if (process.env.NODE_ENV !== 'production' && process.env.POKEORI_UI_TEST === '1') {
    const { TaskDialogueFixture } = await import('./fixture')
    return <TaskDialogueFixture />
  }
  notFound()
}
