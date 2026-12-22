import { notFound } from 'next/navigation'

export default async function BoxEggUiTestPage() {
  if (process.env.NODE_ENV !== 'production' && process.env.POKEORI_UI_TEST === '1') {
    const { BoxEggFixture } = await import('./fixture')
    return <BoxEggFixture now={Date.now()} />
  }
  notFound()
}
