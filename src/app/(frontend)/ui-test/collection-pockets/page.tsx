import { notFound } from 'next/navigation'

export default async function CollectionPocketsUiTestPage() {
  if (process.env.NODE_ENV !== 'production' && process.env.POKEORI_UI_TEST === '1') {
    const { CollectionPocketsFixture } = await import('./fixture')
    return <CollectionPocketsFixture />
  }
  notFound()
}
