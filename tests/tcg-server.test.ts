import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'

test('manual TCG abilities enforce authentication, lock, turn and settlement rules', async () => {
  // Keep server mocks local to this process.
  const child = Bun.spawn(['bun', 'tests/fixtures/tcg-turn-ability.ts'], { stderr: 'pipe' })
  const errors = await new Response(child.stderr).text()
  if (await child.exited) throw new Error(errors || 'Turn fixture failed')
})

test('TCG server modules form an acyclic graph behind the server action boundary', () => {
  const root = 'src/utilities/tcg/server/'
  const visited = new Set<string>()
  function visit(file: string, ancestors: string[]) {
    expect(ancestors).not.toContain(file)
    if (visited.has(file)) return
    const source = readFileSync(root + file, 'utf8')
    expect(source.startsWith("import 'server-only'")).toBe(true)
    expect(source).not.toContain('/research/games/tcg-battle')
    for (const [, name] of source.matchAll(/from ['"](?:\.\/|@\/utilities\/tcg\/server\/)([^'"]+)['"]/g)) {
      visit(name + '.ts', [...ancestors, file])
    }
    visited.add(file)
  }
  for (const name of readdirSync(root)) if (name.endsWith('.ts')) visit(name, [])
})
