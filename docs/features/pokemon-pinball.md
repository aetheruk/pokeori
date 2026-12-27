# Pokémon Pinball

Pokémon Pinball is a deterministic portrait-table arcade activity. The first authored table is **Viridian Garden**, a free, rewardless repeatable practice encounter in Kanto → Test. No story progression or Pokémon ownership changes are attached to it. Table catches and evolutions are local run objectives, not Box transactions.

## Play

- Hold and release the central plunger (Space on keyboard). The charge determines the shot's trajectory into the upper rollover lanes. The lit rollover is worth a once-per-launch skill shot.
- Use both flippers independently (two thumb buttons, or Z/X or Left/Right keyboard). An upstroke transfers the moving surface's velocity to the ball; holding a flipper lets you deflect/cradle without repeated powered kicks.
- Bumper and target hits score, relight and produce brief score popups. Rollovers increase the bonus multiplier to ×5; normal target/ramp chains within three seconds increase the combo multiplier up to ×5. The multiplier resets on an actual ball loss.
- Hit every Poké Ball target to light the current Pokémon's catch mode. A sufficiently fast upward shot through either loop entrance completes it. A second target bank + loop evolves the captured Pokémon, if the table has a matching evolution. After evolution, or catching a species with no evolution, the table advances through its seeded collection.
- Each completed loop earns a lock. Completing the configured number releases two additional balls; during multiball the same loops score double and grant a jackpot. The bounded multiball save permits at most two relaunched balls during the configured short window. When fewer than two remain, multiball ends.
- A new regular ball receives a brief single-use ball save. A central drain costs a ball when not saved; multiball consumes a regular ball only when every active ball drains. After a drain, hold to launch again. Pause stops simulation and clears held controls; a backgrounded tab automatically pauses.
- The first table starts with three balls and a 180-second active-play cap. It finishes when all balls are lost or the timer expires (positive score is a standard arcade success). Optional target score encounters end immediately at that threshold and only count a clear if it was reached. The normal results overlay shows score and table-local captures/evolutions, and the server records personal bests on both outcomes.

## Authoring

`PinballGameConfig.settings` accepts `timeLimit` (10–300 active seconds), `pinball` and optional verified `scoreRewards`. A new table needs data, not a new renderer. Use the logical 360 × 640 portrait coordinate system. Leave the right shooter lane and lower controls clear.

| Field | Purpose |
| --- | --- |
| `name`, `subtitle`, `palette` | Table identification and felt/inlay/brass/accent colours |
| `rails` | Line segments with collision radius and wall, sling or post behavior. A zero-length post is a circular obstacle. |
| `bumpers` | One to eight circular Pokémon-themed rebound bumpers with form, colour and point values |
| `targets` | One to six circular Poké Ball targets that make up the catch bank |
| `lanes` | One to six nonblocking rollover sensors, used for skill shots and bonus |
| `ramps` | One to four scored upward-speed-gated elevated loops, drawn from an authored path; the final point should return to the lower playfield without intersecting a solid obstacle |
| `flippers` | Left/right pivot, length and capsule radius; leave a physically open central drain when both rest |
| `shooterPath` | Guided right-hand shooter lane; final point should have a clear leftward entry into top lanes |
| `capturePool`, `evolutionPool` | Pokémon display forms and optional table-local evolution transitions |
| `balls`, `gravity`, `ballSaveSeconds`, `rampLocks`, `multiballSaveSeconds` | Difficulty, ball rules and multiball cadence |
| `bounceScale` | Optional 0.65–1 rebound strength multiplier for passive surfaces and bumper/sling recoil, preserving powered flipper kick. Omitted legacy round snapshots use 1. |
| `catchBonus`, `evolutionBonus`, `jackpot`, `targetScore` | Scoring and optional immediate completion |

The engine uses fixed 120Hz ticks, bounded ball speed, moving capsule collisions with relative surface velocity, circle collisions, solid walls, rubber sling impulses, elevated ramp/shooter transit and equal-mass multiball contacts. Physics and render coordinates share the same authored layout. Dynamic ball trails, limited score pulses and illuminated targets do not change the simulation. No background audio or new music assets are bundled.

### Lower playfield

Leave room for the ball between slings, side rails and returning guides. Viridian Garden uses shorter flippers with a 32-unit unobstructed resting drain (ball diameter 14), raised and inset slings and steeper return rails. The geometry alone fixes the pinch points, so old frozen rounds remain replay-compatible.

## Reward bubbles

Optional `pinball.bubbles` defines safe, non-overlapping playfield `slots` and independent `rewards` rules. For example:

```ts
{
  id: 'rare-ball',
  score: 1000,
  dropRule: 'every',
  dropChance: 1,
  timeLimit: 5,
  iconItemId: 'great-ball',
  reward: { type: 'item', targetId: 'great-ball', quantity: 1 },
}
```

- `target`: roll once when reaching or passing the score; `every`: once at each crossed multiple (1000, 2000, 3000…), including several thresholds crossed in a single jackpot. The chance is a percentage, seeded by the server round, independent per rule/threshold. Repeating thresholds must be at least 100 points; up to 12 rules and 12 slots per table.
- A successful roll appears in an empty authored slot; occupied slots are never stacked and a crossing with no available slot is spent, not queued. A bubble is a non-solid target on the lower playfield, popped by any free ball (including multiball), never by tapping, and does not alter ball physics. The countdown ring shows the remaining active-play seconds; pause freezes it. Expired or unpopped bubbles give nothing.
- Popped rewards bank at the normal verified results settlement, even if the score objective is missed. The bubble rule is the chance roll; settlement is guaranteed for a collected bubble, without rolling its drop chance again. Standard reward eligibility rules still apply. A bubble does not change score, so it cannot trigger itself. Target-score automatic completion ends the table immediately (including any remaining bubbles).
- Viridian Garden Test demonstrates the mechanic with practice-only Oran Berry/Poké Ball/Great Ball bubbles; no persistent loot or XP is granted there. Real tables can use the same rules for actual inventory or other authored rewards. Omit `bubbles` entirely for tables without bonus loot.

## Integrity and recovery

Start freezes the authored table/time cap and seed in the server-owned round. The client records only timestamped mask changes (left/right/plunger) and terminal tick, not its claimed score. Server replay checks session start time, input order, maximum simulation tick, real elapsed time, terminal state and outcome before any score, win, reward or milestone settlement. The existing activity completion locks/idempotency and verified score reward helper handle reward settlement. Sessions can resume from saved input histories, paused; proof replay is identical to play, not a trusted cached score. The Test table has no authored rewards, generated skill XP or daily game win credit. No Pokémon are added to, consumed from or evolved in the player's Box.

Tests: `bun test tests/pinball.test.ts` checks schema, launch, flipper contact, tunneling, capture/evolution and jackpot, ball saves, adaptive play versus idle, replay and deliberately invalid inputs. The local-only Playwright fixture tests the actual mobile component with real controls and verified settlement, compact layout, and two simultaneous touchscreen flippers in Chromium.

**v0.69.219:** Viridian Garden uses `bounceScale: 0.88` for 12% gentler passive/bumper rebounds. Powered flipper upstrokes and launch speed, geometry, gravity and rewards are unchanged. Already-started rounds without this setting replay with their original physics.
