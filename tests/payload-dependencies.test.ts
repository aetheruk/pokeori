import { describe, expect, test } from 'bun:test'

describe('Payload dependency compatibility', () => {
  const project = Bun.file(new URL('../package.json', import.meta.url))

  test('keeps Payload packages on the same release and GraphQL on the supported major', async () => {
    const { dependencies } = await project.json()

    for (const [name, version] of Object.entries(dependencies)) {
      if (name.startsWith('@payloadcms/')) expect(version).toBe(dependencies.payload)
    }
    expect(dependencies.graphql).toMatch(/^16\./)
  })

  test('does not reintroduce the removed deepmerge dependency', async () => {
    const lockfile = await Bun.file(new URL('../bun.lock', import.meta.url)).text()

    expect(lockfile).not.toMatch(/"deepmerge(?:@[^"]+)?"/)
  })

  test('bundles the Payload integration so admin SCSS is handled at build time', async () => {
    const { default: config } = await import('../next.config.mjs')

    expect(config.serverExternalPackages).not.toContain('@payloadcms/next')
    for (const dependency of ['@payloadcms/graphql', 'graphql', 'graphql-http']) {
      expect(config.serverExternalPackages).toContain(dependency)
    }
    expect(config.outputFileTracingIncludes?.['/*']).toContain('./node_modules/graphql-http/**/*')
  })
})
