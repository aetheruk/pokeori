import { notFound } from 'next/navigation'
import { EventCardFixture } from './fixture'

export default async function EventCardTestPage({ searchParams }: {
  searchParams: Promise<{ feed?: string }>
}) {
  if (
    process.env.NODE_ENV === 'production' ||
    process.env.POKEORI_UI_TEST !== '1'
  )
    notFound()
  return <EventCardFixture liveFeed={(await searchParams).feed === 'live'} />
}
