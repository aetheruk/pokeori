// Bun's compiled app filesystem is read-only. Change only the optimizer's
// writable directory, leaving routing, assets and executable code embedded.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const standaloneRoot = process.argv[2] ?? '.'
const path = join(standaloneRoot, 'node_modules/next/dist/server/image-optimizer.js')
const source = readFileSync(path, 'utf8')
const original = "this.cacheDir = (0, _path.join)(/* turbopackIgnore: true */ distDir, 'cache', 'images');"
const replacement = "this.cacheDir = (0, _path.join)(/* turbopackIgnore: true */ distDir.startsWith('/$bunfs/') ? (0, _path.join)((0, _path.dirname)(process.execPath), '.next') : distDir, 'cache', 'images');"
if (!source.includes(replacement)) {
  if (source.split(original).length !== 2) {
    throw new Error('Recheck the native image cache patch against this version of Next.js.')
  }
  writeFileSync(path, source.replace(original, replacement))
}
