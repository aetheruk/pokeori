function parts(version: string) {
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
    throw new Error('Expected a numeric major.minor.patch release version')
  }
  return version.split('.').map(BigInt)
}

export function assertNewRelease(base: string, head: string) {
  const before = parts(base)
  const after = parts(head)
  for (let i = 0; i < before.length; i++) {
    if (after[i]! > before[i]!) return
    if (after[i]! < before[i]!) break
  }
  throw new Error('Increment package.json version beyond ' + base)
}

if (import.meta.main) {
  const [base, head] = await Promise.all(Bun.argv.slice(2).map(path => Bun.file(path).json()))
  assertNewRelease(base.version, head.version)
}
