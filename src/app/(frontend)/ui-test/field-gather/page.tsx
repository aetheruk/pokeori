import { notFound } from 'next/navigation'

export default async function FieldGatherTestPage() {
  if (process.env.NODE_ENV === 'production' || process.env.POKEORI_UI_TEST !== '1') notFound()
  const { FieldGatherFixture } = await import('./fixture')
  return <FieldGatherFixture />
}
