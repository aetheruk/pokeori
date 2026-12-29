import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-game-canvas p-6 text-game-ink">
      <section className="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border border-game-border-strong bg-game-surface p-6 text-center sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-game-teal-strong">
          404
        </p>
        <h1 className="font-display text-2xl font-semibold text-game-ink">
          Page not found
        </h1>
        <p className="text-sm leading-relaxed text-game-muted">
          The page you tried to open does not exist or has moved.
        </p>
        <Link
          href="/game"
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-game-charcoal px-5 py-2 text-sm font-semibold text-game-cream transition-colors hover:bg-game-charcoal-strong"
        >
          Back to Pokeori
        </Link>
      </section>
    </main>
  )
}
