import { notFound } from 'next/navigation'

export default async function ResearchShinyTestPage({
  searchParams,
}: { searchParams: Promise<{ mode?: string; shiny?: string }> }) {
  if (process.env.NODE_ENV === 'production' || process.env.POKEORI_UI_TEST !== '1') notFound()
  const { ResearchShinyFixture } = await import('./fixture')
  const { mode, shiny } = await searchParams
  return <ResearchShinyFixture mode={mode ?? 'compare'} shiny={shiny !== '0'} />
}
