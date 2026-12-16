import { notFound } from 'next/navigation'

export default async function PreGameTestPage() {
  if (process.env.NODE_ENV === 'production' || process.env.POKEORI_UI_TEST !== '1') notFound()
  const { PreGameFixture } = await import('./fixture')
  return <PreGameFixture />
}
