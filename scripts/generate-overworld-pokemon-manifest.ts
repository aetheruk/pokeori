import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { allPokemon } from '../src/data/pokemon'
import formSpriteMap from '../src/data/pokemon-overworld-form-sprite-map.json'

const publicRoot = join(import.meta.dir, '../public')
const normalRoot = '/games/overworld/pokemon-pack/Graphics/Characters/Followers'
const shinyRoot = '/games/overworld/pokemon-pack/Graphics/Characters/Followers-shiny'
const output: Record<
  string,
  {
    name: string
    speciesId: number
    normal: string
    shiny?: string
    female?: string
    shinyFemale?: string
  }
> = {}
const followerAssets: Record<string, { src: string; palette: 'normal' | 'shiny'; frameWidth?: number; frameHeight?: number }> = {}

const filenameStem = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
const exists = (url: string) => existsSync(join(publicRoot, url.replace(/^\//, '')))
const baseSpriteStemOverrides: Record<number, string> = {
  29: 'NIDORANfE',
  32: 'NIDORANmA',
  // Essentials orders Vivillon by pattern name; Pokeori uses Meadow as base.
  666: 'VIVILLON_8',
}

// Visually verified normal/shiny filename and source differences.
const shinySpriteStemOverrides: Record<string, string> = {
  '10233': 'PMDCOLLAB_10233',
  '10297': 'WILLOW_10297',
  '10310': 'WILLOW_10310',
  '10281': 'WILLOW_10281',
  '10280': 'WILLOW_10280',
  '10279': 'WILLOW_10279',
  '10278': 'WILLOW_10278',
  '10305': 'WILLOW_10305',
  '10304': 'WILLOW_10304',
  '10069': 'WILLOW_10069',
  '10060': 'WILLOW_10060',
  '10058': 'WILLOW_10058',
  '10076': 'WILLOW_10076',
  '10089': 'WILLOW_10089',
  '10054': 'WILLOW_10054',
  '10053': 'WILLOW_10053',
  '10064': 'WILLOW_10064',
  '10050': 'WILLOW_10050',
  '10049': 'WILLOW_10049',
  '10047': 'WILLOW_10047',
  '10046': 'WILLOW_10046',
  '10045': 'WILLOW_10045',
  '10043': 'WILLOW_10043',
  '10041': 'WILLOW_10041',
  '10040': 'WILLOW_10040',
  '10073': 'WILLOW_10073',
  '10090': 'WILLOW_10090',
  '10036': 'WILLOW_10036',
  '10035': 'WILLOW_10035',
  '10033': 'WILLOW_10033',
  '10190': 'WILLOW_10190',
  '10228': 'WILLOW_10228',
  '10227': 'WILLOW_10227',
  '10226': 'WILLOW_10226',
  '10225': 'WILLOW_10225',
  '10224': 'WILLOW_10224',
  '10223': 'WILLOW_10223',
  '10222': 'WILLOW_10222',
  '10221': 'WILLOW_10221',
  '10220': 'WILLOW_10220',
  '10219': 'WILLOW_10219',
  '10218': 'WILLOW_10218',
  '10217': 'WILLOW_10217',
  '10216': 'WILLOW_10216',
  '10215': 'WILLOW_10215',
  '10214': 'WILLOW_10214',
  '10213': 'WILLOW_10213',
  '10212': 'WILLOW_10212',
  '10211': 'WILLOW_10211',
  '10210': 'WILLOW_10210',
  '10209': 'WILLOW_10209',
  '10208': 'WILLOW_10208',
  '10207': 'WILLOW_10207',
  '10206': 'WILLOW_10206',
  '10205': 'WILLOW_10205',
  '10204': 'WILLOW_10204',
  '10203': 'WILLOW_10203',
  '10202': 'WILLOW_10202',
  '10201': 'WILLOW_10201',
  '10200': 'WILLOW_10200',
  '10199': 'WILLOW_10199',
  '10198': 'WILLOW_10198',
  '10197': 'WILLOW_10197',
  '10196': 'WILLOW_10196',
  '10195': 'WILLOW_10195',
  '1012': 'POLTHCAGEIST',
  '10277': 'TERAPAGOS_2s',
  '10300': 'WILLOW_10300',
  '10080': 'PIKACHU_8_female',
  '10081': 'PIKACHU_4_female',
  '10082': 'PIKACHU_7_female',
  '10083': 'PIKACHU_6_female',
  '10084': 'PIKACHU_5_female',
  '10085': 'PIKACHU_3_female',
  '10094': 'PIKACHU_9',
  '10095': 'PIKACHU_11',
  '10096': 'PIKACHU_10',
  '10097': 'PIKACHU_12',
  '10098': 'PIKACHU_13',
  '10099': 'PIKACHU_14',
  '10148': 'PIKACHU_15',
}

function addPokemonFormSprite(
  params: {
    formId: string
    speciesId: number
    name: string
    stem: string
    genderDifference: boolean
    requireSheet?: boolean
  },
) {
  const { formId, speciesId, name, stem, genderDifference, requireSheet = true } = params
  const normal = `${normalRoot}/${stem}.png`
  if (!exists(normal) && requireSheet) {
    throw new Error(`Mapped Pokémon follower sheet is missing: ${stem}.png (${formId})`)
  }
  if (!exists(normal)) return

  const shiny = `${shinyRoot}/${shinySpriteStemOverrides[formId] || stem}.png`
  const female = `${normalRoot}/${stem}_female.png`
  const shinyFemale = `${shinyRoot}/${stem}_female.png`
  output[formId] = {
    name,
    speciesId,
    normal,
    ...(exists(shiny) ? { shiny } : {}),
    ...(genderDifference && exists(female) ? { female } : {}),
    ...(genderDifference && exists(shinyFemale) ? { shinyFemale } : {}),
  }
}

for (const species of allPokemon) {
  const form = species.forms.find((entry) => entry.form === 'base') || species.forms[0]
  if (!form || form.id !== String(species.id)) continue

  const stem = baseSpriteStemOverrides[species.id] || filenameStem(form.name)
  addPokemonFormSprite({
    formId: form.id,
    speciesId: species.id,
    name: form.name,
    stem,
    genderDifference: species.has_gender_differences,
    requireSheet: false,
  })

  for (const alternateForm of species.forms) {
    if (alternateForm.id === form.id) continue
    const alternateStem = (formSpriteMap as Record<string, string>)[alternateForm.id]
    if (!alternateStem) continue
    addPokemonFormSprite({
      formId: alternateForm.id,
      speciesId: species.id,
      name: alternateForm.name,
      stem: alternateStem,
      genderDifference: species.has_gender_differences && species.id !== 25,
    })
  }
}

const registeredFormIds = new Set(allPokemon.flatMap((species) => species.forms.map((form) => form.id)))
for (const formId of Object.keys(formSpriteMap)) {
  if (!registeredFormIds.has(formId)) {
    throw new Error(`Mapped follower sprite references unknown Pokémon form: ${formId}`)
  }
}

for (const [folder, palette] of [
  ['Followers', 'normal'],
  ['Followers-shiny', 'shiny'],
] as const) {
  const root = join(publicRoot, 'games/overworld/pokemon-pack/Graphics/Characters', folder)
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.png')) continue
    const stem = entry.name.replace(/\.png$/i, '')
    const png = readFileSync(join(root, entry.name))
    const width = png.readUInt32BE(16)
    const height = png.readUInt32BE(20)
    if (width % 4 || height % 4) throw new Error(`Follower requires a four-by-four sheet: ${entry.name}`)
    followerAssets[`pokemon-follower-${palette}:${stem}`] = {
      src: `/games/overworld/pokemon-pack/Graphics/Characters/${folder}/${entry.name}`,
      palette,
      ...(width !== 256 || height !== 256 ? { frameWidth: width / 4, frameHeight: height / 4 } : {}),
    }
  }
}

writeFileSync(
  join(import.meta.dir, '../src/data/pokemon-overworld-sprite-manifest.json'),
  `${JSON.stringify(output, null, 2)}\n`,
)
console.info(`Registered ${Object.keys(output).length} verified Pokémon form sheets.`)
const registryPath = join(import.meta.dir, '../src/data/pokemon-overworld-follower-assets.json')
// Avoid rewriting thousands of unchanged entries when filesystem order differs.
const existingRegistry = existsSync(registryPath)
  ? Object.keys(JSON.parse(readFileSync(registryPath, 'utf8')))
  : []
const stableRegistry = Object.fromEntries(
  [...new Set([...existingRegistry, ...Object.keys(followerAssets).sort()])]
    .filter((key) => Object.hasOwn(followerAssets, key))
    .map((key) => [key, followerAssets[key]]),
)
writeFileSync(registryPath, `${JSON.stringify(stableRegistry, null, 2)}\n`)
console.info(`Registered ${Object.keys(followerAssets).length} source follower assets.`)
