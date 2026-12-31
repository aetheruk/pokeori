import { notFound } from 'next/navigation'

export default async function CoinPusherTestPage() {
  if (process.env.NODE_ENV === 'production' || process.env.POKEORI_UI_TEST !== '1') notFound()
  const { CoinPusherFixture } = await import('../coin-pusher-fixture')
  return <CoinPusherFixture />
}
