# Pokémon Auto Chess proof of concept

**Development-only prototype**. The isolated `/ui-test/auto-chess` route requires the existing `POKEORI_UI_TEST=1` flag and is unavailable in production. It does not register an Explore encounter, grant rewards, consume actual items/Pokémon, or write any player state. The core engine is pure and can be reused by a future authenticated encounter, but client-only results must never award game-economy rewards.

## Play loop

- Start with 10 temporary coins, three lives and three deployment slots. Preview the opponent's formation.
- The shop contains five offers. Buy a Pokémon into the five-slot bench, tap it, then tap an available square of the lower half of the 6 × 6 board. Tap a deployed Pokémon and a square to move or swap it. An empty bench slot recalls the selected deployed piece; sell a selected piece for its investment less one coin. A reroll costs one coin. Purchase a fourth/fifth deployment slot for five/eight coins.
- Three equal-rank Pokémon of one evolution family automatically merge into the next rank, prioritising an existing deployed position. Three ranks maximum; two-stage families gain a third-star upgraded final form.
- Distinct families of a shared type activate tier-one/tier-two synergy at two/three Pokémon. Matching units obtain 12/24% extra attack and 7.5/15% extra HP; the strongest active type bonus applies. Duplication does not count towards synergy.
- Press Battle. Combat resolves automatically with 230 ms deterministic simulation ticks, movement through unoccupied cells, speed-based attack cooldowns, actual Pokémon type advantages (clamped to 0.35–2× for the prototype), melee guard/striker or ranged caster roles, dual-type best attack, and visible attack trails and damage. Damage applies simultaneously each tick. All opponents defeated is a win; all teammates defeated or the tick limit is a loss.
- Win earns two bonus coins; each round grants five coins, plus savings interest of one per five unspent coins capped at two. Losing costs one life. Teams recover to their full health each round. Fight through eight authored escalating CPU rounds or until all lives are exhausted. Replay randomises the starting shop.

## Future production work

Introduce a data-backed encounter schema for authored waves, map/terrain, offer pools, prices, starting life/coin/slot rules, difficulty and reward thresholds. Server-generated seed and authenticated entry snapshot must freeze the configuration. Verify a bounded sequence of recruitment, sale, reroll, placement and round-start actions by replaying the deterministic engine server-side. Add session recovery, normal results/reward flow, a rewardless test encounter and mobile balance/playability testing. Expand synergy effects and roles only after evaluating the prototype's basic play loop.

## Tests

`bun test tests/auto-chess.test.ts` verifies shop/evolution, placement/bench/capacity boundaries, type bonuses and bounded deterministic full-wave simulation. `e2e/auto-chess.pw.ts` drives mobile recruitment, evolution, movement, two rounds, and a Fire synergy.

## Mobile presentation

The prototype uses a combined coin/life/deployment chip and a circular round indicator, a checkerboard with distinct team territory, and real Pokémon portraits for reserve and shop slots. Type badges, coin prices and small duplicate markers replace permanent descriptions. Selecting a Pokémon highlights valid deployment tiles and reveals its name, types and sell control. A help button opens a short rules modal; the shop and bench disappear during combat so the battlefield can sit at the centre of the screen. The existing mechanics and deterministic run are unchanged.
