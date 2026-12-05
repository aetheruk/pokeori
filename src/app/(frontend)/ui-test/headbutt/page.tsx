import { notFound } from 'next/navigation'

export default async function HeadbuttTestPage() {
  if (process.env.NODE_ENV !== 'production' && process.env.POKEORI_UI_TEST === '1') {
    const { HeadbuttFixture } = await import('./fixture')
    return <HeadbuttFixture />
  }
  notFound()
}
