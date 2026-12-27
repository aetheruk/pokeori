# Pokémon Auto Chess

**Live practice encounter (0.69.219).** Find Pokémon Auto Chess in Explore → Kanto → Test. It is free to launch and replay, uses temporary recruits and coins, and pays no rewards or skill XP. It does not require space in the Box. First entry uses the teaching shop and fixed seed; Play Again starts a fresh seeded shop. The original development-only route remains available for isolated UI checks.

## Play loop

- Start with 10 temporary coins, three lives and three deployment slots. Preview the opponent's formation.
- The shop contains five offers. Buy a Pokémon into the five-slot bench, tap it, then tap an available square of the lower half of the 6 × 6 board. Tap a deployed Pokémon and a square to move or swap it. An empty bench slot recalls the selected deployed piece; sell a selected piece for its investment less one coin. A reroll costs one coin. Purchase a fourth/fifth deployment slot for five/eight coins.
- Three equal-rank Pokémon of one evolution family automatically merge into the next rank, prioritising an existing deployed position. Three ranks maximum; two-stage families gain a third-star upgraded final form.
- Distinct families of a shared type activate tier-one/tier-two synergy at two/three Pokémon. Matching units obtain 12/24% extra attack and 7.5/15% extra HP; the strongest active type bonus applies. Duplication does not count towards synergy.
- Press Battle. Combat resolves automatically with 230 ms deterministic simulation ticks, movement through unoccupied cells, speed-based attack cooldowns, actual Pokémon type advantages (clamped to 0.35–2× for the prototype), melee guard/striker or ranged caster roles, dual-type best attack, and visible attack trails and damage. Damage applies simultaneously each tick. All opponents defeated is a win; all teammates defeated or the tick limit is a loss.
- Win earns two bonus coins; each round grants five coins, plus savings interest of one per five unspent coins capped at two. Losing costs one life. Teams recover to their full health each round. Fight through eight authored escalating CPU rounds or until all lives are exhausted. Replay randomises the starting shop.

## Runtime and verification

The authenticated game session stores the versioned classic ruleset, a server-owned seed and entry timestamp in the normal game activity state. The client records up to 1,024 valid decisions (recruit, reroll, expand, place, sell, battle and next round); the complete server replay derives all coins, evolution, positioning, HP, wins and losses. Only a terminal result or explicit abandonment can settle. No client score is accepted. The same transcript supports sessionStorage reload recovery, including a battle already launched; a 2-hour session lifetime allows paused play. Completion uses the existing idempotent activity settlement and standard result overlay. Test completions do not award skill XP, ability bonuses or daily progress. Both rewards and requirements are empty. The help modal has a Leave run action.

The classic v1 catalogue and eight waves are fixed for transcript compatibility. Future rulesets can add authored waves, offer pools, costs, board dimensions, difficulty and reward thresholds without changing already-started classic runs. Expand synergy effects and roles after evaluating the practice encounter.

## Tests

`bun test tests/auto-chess.test.ts` verifies shop/evolution, placement/bench/capacity boundaries, type bonuses and bounded deterministic full-wave simulation. `e2e/auto-chess.pw.ts` drives mobile recruitment, evolution, movement, two rounds, and a Fire synergy. A recorded legal 98-action transcript wins all eight rounds without losing a life. The production fixture in `e2e/auto-chess-live.pw.ts` tests preparation reload, battle-result reload, verified abandonment and replay.

## Mobile presentation

The prototype uses a combined coin/life/deployment chip and a circular round indicator, a checkerboard with distinct team territory, and real Pokémon portraits for reserve and shop slots. Type badges, coin prices and small duplicate markers replace permanent descriptions. Selecting a Pokémon highlights valid deployment tiles and reveals its name, types and sell control. A help button opens a short rules modal; the shop and bench disappear during combat so the battlefield can sit at the centre of the screen. The existing mechanics and deterministic run are unchanged.
