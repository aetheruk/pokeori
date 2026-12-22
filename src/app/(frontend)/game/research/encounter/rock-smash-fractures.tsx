const FRACTURES = [
  {
    // A hairline starts at a seam on the lit face of the largest slab.
    crease: 'M27 38 32 35 35.6 35.5 38 33 40 30.6 44.8 29.1 48.4 24.8 52.7 23 56.7 17.8 63 13 57.5 18.4 53.5 24.1 49.3 25.7 45.5 30.4 41 32 39 34.5 36.4 37 32.5 36.3Z',
    edge: 'M32.5 36.2 36.4 37 41 32 45.5 30.4 49.3 25.7 53.5 24.1 51 26 50 26 46 31 42 32.7 36.8 37.8Z',
  },
  {
    // An uneven split widens from the first crack to the lower slab edge.
    crease: 'M41 31 45 34 47 33 51 38 55 39 56 44 61 45 64 52 68 56 62 53 59 48 54 47 53 42 49 41 46 37 44 38Z M50 39 48 43 44 44 41 47 43 43 46 42 48 38Z',
    edge: 'M45 37 49 41 53 42 54 47 59 48 62 53 64 55 60 53 58 49 53 48 52 43 48 42Z M46 42 49 40 48 44 44 45Z',
  },
  {
    // At the last stage, the lower stone also starts to shear away.
    crease: 'M62 53 57 57 56 63 51 64 48 70 44 72 46 78 41 84 38 92 40 83 44 78 42 72 46 69 49 61 53 60 55 55Z M49 62 44 62 39 66 34 65 38 65 43 61 47 60Z M56 61 60 65 64 66 65 72 69 76 64 73 62 68 58 67 54 64Z',
    edge: 'M43 73 46 78 41 84 38 92 40 84 44 79Z M49 63 51 64 48 70 45 72 46 69Z M56 63 59 66 63 68 65 73 61 69 57 68Z',
  },
] as const

export function RockSmashFractures({
  taps,
  requiredTaps,
}: {
  taps: number
  requiredTaps?: number
}) {
  if (!requiredTaps || taps < Math.ceil(requiredTaps / 4)) return null

  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden="true">
      {FRACTURES.map(({ crease, edge }, index) =>
        taps >= Math.ceil((requiredTaps * (index + 1)) / 4) ? (
          <g key={crease}>
            <path d={edge} fill="#ffe1a1" fillOpacity=".43" />
            <path d={crease} fill="#48281f" fillOpacity=".9" />
          </g>
        ) : null,
      )}
      {taps >= Math.ceil(requiredTaps * 3 / 4) && (
        <path
          d="m45 36 2-1 1.8 2.6-2.1 1.2z m11 10 2.4.8.8 1.5-2.7-.2z m-8 16 1.6-1.8 1.2 1.5-1.4 1.4z"
          fill="#bd8445"
        />
      )}
    </svg>
  )
}
