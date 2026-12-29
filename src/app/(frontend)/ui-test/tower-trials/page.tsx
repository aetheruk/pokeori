import { notFound } from 'next/navigation'

export default async function TowerTrialsUiTestPage({ searchParams }: { searchParams: Promise<{ gym?: string }> }) {
  if (process.env.NODE_ENV !== 'production' && process.env.POKEORI_UI_TEST === '1') {
    const { TowerTrialsFixture } = await import('./fixture')
    return <TowerTrialsFixture bugsy={(await searchParams).gym === 'bugsy'} />
  }
  notFound()
}
