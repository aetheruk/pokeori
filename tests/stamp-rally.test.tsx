import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { StampCardView } from '@/components/game/stamp-rally/stamp-card'
import { StampBonusGuide } from '@/components/game/stamp-rally/stamp-bonus-guide'
import { getCurrency } from '@/data/currencies'
import { getItemSpriteUrl } from '@/data/items/utils'
import { route29Requirements } from '@/data/route-29'
import {
  advanceStampCard,
  getStampCardPayout,
  getStampClaimSlot,
  getStampTypeCounts,
  POKE_MILES_ID,
  STAMP_CARD_ITEM_ID,
  STAMP_RALLY_INTRO_ID,
  type PokemonStamp,
} from '@/data/stamp-rally'
import { newBarkTownTasks } from '@/data/tasks/entries/new-bark-town'
import { buildStampPool, rollPokemonStamp } from '@/utilities/stamp-rally'

const pidgey: PokemonStamp = { formId: '16', name: 'Pidgey', types: ['normal', 'flying'], shiny: false }
const rattata: PokemonStamp = { formId: '19', name: 'Rattata', types: ['normal'], shiny: false }
const wooper: PokemonStamp = { formId: '194', name: 'Wooper', types: ['water', 'ground'], shiny: false }
const marill: PokemonStamp = { formId: '183', name: 'Marill', types: ['water', 'fairy'], shiny: false }
const pikachu: PokemonStamp = { formId: '25', name: 'Pikachu', types: ['electric'], shiny: false }

test('cards do not expire and the fifth stamp allows one stamp on the replacement that day', () => {
  const first = advanceStampCard(null, '2026-12-04', pidgey)!
  expect(first.state.card.startedOn).toBe('2026-12-04')
  const days = ['2026-12-27', '2026-12-30', '2027-01-01', '2027-01-10']
  let result = first
  for (const day of days) result = advanceStampCard(result.state, day, pidgey)!
  expect(result.completedCard).toEqual({ startedOn: '2026-12-04', stamps: Array(5).fill(pidgey) })
  expect(result.payout?.total).toBe(1_000)
  expect(result.state.card).toEqual({ startedOn: '2027-01-10', stamps: [] })
  expect(getStampClaimSlot(result.state, '2027-01-10')).toBe('rollover')
  const rollover = advanceStampCard(result.state, '2027-01-10', rattata)!
  expect(rollover.state.card).toEqual({ startedOn: '2027-01-10', stamps: [rattata] })
  expect(rollover.payout).toBeNull()
  expect(advanceStampCard(rollover.state, '2027-01-10', pidgey)).toBeNull()
  expect(advanceStampCard(result.state, '2027-01-09', pidgey)).toBeNull()
  expect(advanceStampCard(result.state, '2027-01-11', pidgey)?.state.card.stamps).toEqual([pidgey])
  expect(getStampClaimSlot(rollover.state, '2027-01-11')).toBe('daily')
})

test('only the top type reward stacks with shinies, never the standard reward', () => {
  const shinyPidgey = { ...pidgey, shiny: true }
  const mixed = [shinyPidgey, pidgey, rattata, marill, wooper]
  expect(getStampTypeCounts(mixed).slice(0, 3)).toEqual([['normal', 3], ['flying', 2], ['water', 2]])
  expect(getStampCardPayout(mixed)).toMatchObject({ base: 0, typeBonus: 250, shinyBonus: 500, total: 750 })
  expect(getStampCardPayout([pidgey, pidgey, pidgey, wooper, marill])?.total).toBe(250)
  expect(getStampCardPayout([pidgey, pidgey, pidgey, rattata, marill])?.total).toBe(250)
  expect(getStampCardPayout([pidgey, rattata, wooper, marill, pikachu])?.total).toBe(100)
  expect(getStampCardPayout([shinyPidgey, rattata, wooper, marill, pikachu])?.total).toBe(500)
  expect(getStampCardPayout([shinyPidgey, shinyPidgey, pidgey, pidgey, pidgey])?.total).toBe(2_000)
  expect(getStampCardPayout(mixed.slice(0, 4))).toBeNull()
  expect(getStampTypeCounts([{ ...pidgey, types: ['normal', 'normal'] }])).toEqual([['normal', 1]])
})

test('stamp pool has one entry per known species and never substitutes an unseen base form', () => {
  const pool = buildStampPool([
    { speciesId: 19, formId: '10091', seen: true },
    { speciesId: 19, formId: '10091', caught: true },
    { speciesId: 19, formId: '19', seen: false },
    { speciesId: 16, formId: '16', seen: true },
    { speciesId: 25, formId: '25', caught: false },
  ])
  expect(pool.map(({ formId }) => formId)).toEqual(['16', '10091'])
  expect(pool[1]?.types).toEqual(['dark', 'normal'])
})

test('the intro follows the Route 29 gate and the card artwork and currency are registered', () => {
  const intro = newBarkTownTasks.find(({ id }) => id === STAMP_RALLY_INTRO_ID)
  expect(intro).toMatchObject({ category: 'Johto', subCategory: 'New Bark Town', requirements: route29Requirements })
  expect(getItemSpriteUrl(STAMP_CARD_ITEM_ID)).toBe('/sprites/items/certificate.avif')
  expect(getCurrency(POKE_MILES_ID)).toMatchObject({ name: 'PokéMiles', iconId: 'certificate' })
})

test('shiny roll is independent from the species roll and has exactly one winning draw in 50', () => {
  const bounds: number[] = []
  const high = (bound: number) => { bounds.push(bound); return bound - 1 }
  expect(rollPokemonStamp([pidgey, rattata], high)).toEqual(rattata)
  expect(bounds).toEqual([2, 50])
  expect(rollPokemonStamp([pidgey, rattata], () => 0)).toEqual({ ...pidgey, shiny: true })
  expect(rollPokemonStamp([], high)).toBeNull()
})

test('card view is sprite-only, with an accessible label and centred start date', () => {
  const markup = renderToStaticMarkup(
    <StampCardView card={{ startedOn: '2026-12-04', stamps: [{ ...pidgey, shiny: true }, rattata] }} />,
  )
  expect(markup).toContain('2/5 stamps')
  expect(markup).toContain('bg-[#b72c3b]')
  expect(markup).toContain('bg-white px-2.5 py-1 text-[11px] font-extrabold tabular-nums text-black')
  expect(markup).toContain('aria-label="Stamp 1: Shiny Pidgey, normal and flying"')
  expect(markup).toContain('/sprites/pokemon/home/shiny/16.avif')
  expect(markup).toContain('Stamp 5: empty')
  expect(markup).toContain('dateTime="2026-12-04"')
  expect(markup).not.toContain('>Pidgey<')
  expect(markup).not.toContain('>normal<')
})

test('reward guide ticks either the fallback or the applicable bonuses', () => {
  const markup = renderToStaticMarkup(<StampBonusGuide card={{
    startedOn: '2026-12-04',
    stamps: [{ ...pidgey, shiny: true }, pidgey, rattata],
  }} />)
  expect(markup).toContain('>100<')
  expect(markup).toContain('>250<')
  expect(markup).toContain('>1,000<')
  expect(markup).toContain('>+500<')
  for (const ball of ['poke-ball', 'great-ball', 'ultra-ball', 'master-ball']) {
    expect(decodeURIComponent(markup)).toContain(getItemSpriteUrl(ball))
  }
  expect(markup.match(/alt="PokéMiles"/g)).toHaveLength(4)
  expect(markup).toContain('grid grid-cols-1 gap-1.5')
  expect(markup).not.toContain('Only the highest type bonus applies')
  expect(markup).not.toContain('Standard reward<span')
  expect(markup.match(/matched on this card/g)).toHaveLength(2)
  const standard = renderToStaticMarkup(<StampBonusGuide card={{
    startedOn: '2026-12-04',
    stamps: [pidgey, rattata],
  }} />)
  expect(standard).toContain('Standard reward<span')
  expect(standard.match(/matched on this card/g)).toHaveLength(1)
})

test('server claim rejects locked players and settles the card, inventory and PokéMiles exactly once', () => {
  const result = Bun.spawnSync({
    cmd: [process.execPath, 'tests/fixtures/stamp-rally-settlement.ts'],
    stdout: 'pipe',
    stderr: 'pipe',
  })
  expect(result.stdout.toString() + result.stderr.toString()).toContain('Stamp Rally settlement passed')
  expect(result.exitCode).toBe(0)
})
