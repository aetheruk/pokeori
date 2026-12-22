import Image from 'next/image'

function normalizePokemonBackgroundPath(path?: string | null) {
  const filename = path?.split('/').pop()
  if (!filename) return null

  return `/backgrounds/${filename
    .replace(/\.(png|jpe?g|webp)$/i, '.avif')
    .replaceAll('_', '-')}`
}

export function BoxTileBackground({
  path,
  sizes = '(max-width: 768px) 16vw, 120px',
}: {
  path?: string | null
  sizes?: string
}) {
  const src = normalizePokemonBackgroundPath(path)
  if (!src) return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit] bg-game-surface"
    >
      <Image src={src} alt="" fill sizes={sizes} className="object-cover opacity-75" />
      <div className="absolute inset-0 bg-gradient-to-br from-game-surface/15 via-transparent to-game-ink/35" />
    </div>
  )
}
