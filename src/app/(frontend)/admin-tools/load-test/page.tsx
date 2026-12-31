import { getGameRequestContext } from '@/utilities/game-request-context'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import LoadTestDashboard from './load-test-dashboard'

export const metadata = {
  title: 'Load testing | Pokeori',
  robots: { index: false, follow: false },
}

async function AdminLoadTest() {
  const { user } = await getGameRequestContext()
  if (user?.isAdmin !== true) notFound()
  return <LoadTestDashboard />
}
export default function LoadTestPage() {
  return (
    <Suspense
      fallback={
        <p className="p-6 text-game-muted">Checking administrator access…</p>
      }
    >
      <AdminLoadTest />
    </Suspense>
  )
}
