import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { items } from './physics.js'

const here = import.meta.dir
const read = (path) => readFileSync(join(here, path), 'utf8')
function embedded(path, mime) {
  const data = readFileSync(join(here, path)).toString('base64')
  return `data:${mime};base64,${data}`
}

// Reuse the game's original art without making the offline demo depend on Next.
export async function buildDemo() {
  const sprites = Object.fromEntries(
    items.map((name) => {
      const dir = name.endsWith('-ball') ? 'balls/' : ''
      return [
        name,
        embedded(`../../public/sprites/items/${dir}${name}.avif`, 'image/avif'),
      ]
    }),
  )
  const result = await Bun.build({
    entrypoints: [join(here, 'app.js')],
    target: 'browser',
    format: 'iife',
    minify: true,
    define: { POKEGRAB_SPRITES: JSON.stringify(sprites) },
  })
  if (!result.success)
    throw new AggregateError(result.logs, 'PokeGrab build failed')
  const script = await result.outputs[0].text()
  const styles = read('style.css').replace(/assets\/(\w+\.woff2)/g, (_, name) =>
    embedded(`fonts/${name}`, 'font/woff2'),
  )
  const notices = readdirSync(join(here, 'notices'))
    .sort()
    .map((file) => read(`notices/${file}`))
    .join('\n\n')
  return read('index.html')
    .replace('/*styles*/', () => styles)
    .replace('/*game*/', () => script.replaceAll('</script', '<\\/script'))
    .concat('\n<!--\n', notices.replaceAll('--', '- -'), '\n-->\n')
}

if (import.meta.main) {
  const output = join(here, 'dist/PokeGrab.html')
  await Bun.write(output, await buildDemo())
  console.log(`Open ${output} in a WebGL 2 browser.`)
}
