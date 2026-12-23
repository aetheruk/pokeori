export function sampleRate(
  configured = process.env.GAME_PERFORMANCE_SAMPLE_RATE,
  legacy = process.env.GAME_PERFORMANCE_SAMPLING,
) {
  const value = configured?.trim()
  if (!value) return legacy === 'true' ? 0.01 : 0
  if (!/^(?:0(?:\.\d+)?|1(?:\.0+)?)$/.test(value)) return 0
  return Number(value)
}
