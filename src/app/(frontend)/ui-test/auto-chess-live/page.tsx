import { notFound } from 'next/navigation'
export default async function AutoChessLiveTestPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>
}) {
  if (
    process.env.NODE_ENV === 'production' ||
    process.env.POKEORI_UI_TEST !== '1'
  )
    notFound()
  const { AutoChessLiveFixture } = await import('./fixture')
  const mode = (await searchParams).mode
  return (
    <AutoChessLiveFixture
      mode={
        mode === 'academy' ||
        mode === 'endless' ||
        mode === 'catalogue' ||
        mode === 'items' ||
        mode === 'items-fixed' ||
        mode === 'items-endless'
          ? mode
          : 'classic'
      }
    />
  )
}
