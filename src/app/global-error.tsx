'use client'

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center bg-[#f5f5f5] p-6 text-[#293532] antialiased">
        <main
          className="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border border-[#287f7a]/25 bg-[#f9f9f9] p-6 text-center shadow-sm"
          role="alert"
          aria-live="assertive"
        >
          <h1 className="text-xl font-semibold">Something went wrong</h1>
          <p className="text-sm leading-relaxed text-[#6b6f6d]">
            Pokeori ran into an unexpected error. Try again, or reload the app if the issue persists.
          </p>
          <div className="flex w-full gap-2">
            <button
              type="button"
              onClick={reset}
              className="min-h-11 flex-1 rounded-md bg-[#293532] px-4 py-2 text-sm font-semibold text-[#f9f9f9] hover:bg-[#1d2522]"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-11 flex-1 rounded-md border border-[#287f7a]/35 bg-[#fcfcfc] px-4 py-2 text-sm font-semibold text-[#293532]"
            >
              Reload
            </button>
          </div>
        </main>
      </body>
    </html>
  )
}
