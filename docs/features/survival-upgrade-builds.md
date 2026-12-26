# Pokémon Survival V3: build system

The goal is a replayable, short mobile roguelite rather than a sequence of
interchangeable percentage bonuses. All upgrades last for the current run
only. The player's companion still determines its native attack, stat profile,
and two evolution branches. Persistent EVs/IVs and battle moves do not change
the arcade stat calculation.

## Level-up draft

Normal level-ups offer up to three distinct cards. The existing Power,
Haste, Reach, Agility, Vitality, Magnet, Echo, Guard, and (where appropriate)
Affinity cards remain available. Family diversity prevents all three cards
from doing substantially the same job if another family is available. A
weighted roll favours common cards, existing investments, and sustain
options when the player is below half health. Rare cards are useful
alternatives, not mandatory higher-power versions of common ones.

The first upgrade uses the familiar V2 choices; V3 introduces rankable
specialists from level 3. Evolution and mastery still replace the normal
draft at their authored milestone levels, rather than competing with a
generic upgrade. A pending synergy, once earned, reserves a card slot on
ordinary level-ups until the player chooses it; other choices remain random.
Synergies are available from level 6. The draft only includes specialists
whose effect can actually work with the player's primary type or current
evolution pattern; for example, a piercing attack cannot roll a trail-duration
perk.

## New specialists

Each has three ranks. Percentages are additive to the corresponding
stat bonus, with finite specialist caps.

| Upgrade | Family | Rarity | Per rank |
|---|---|---|---|
| Precision | Attack | Common | +7 percentage points critical chance; crit multiplier 1.5× |
| Ricochet | Control | Common | +40 hundredths of a tile chain/volley jump reach |
| Persistence | Control | Common | +4 simulation ticks field/trail duration |
| Expansion | Control | Common | +12 hundredths of a tile radius for field/trail/nova/pull |
| Momentum | Mobility | Common | +6% attack damage while moving |
| Barrier | Sustain | Rare | Absorb 5 damage on an eligible hit per 70 ticks of recharge |
| Regrowth | Sustain | Common | Heal 1 HP every fifth defeat |
| Scavenger | Economy | Rare | +10 percentage points chance of one extra energy on ordinary defeat |
| Duelist | Attack | Rare | +8% damage against Alphas |
| Affliction | Control | Common | +3 ticks of slow, burn and exposure duration |

One simulation tick is 100ms. Supplemental damage and healing are calculated
from the verified run's accumulated upgrade ranks; no stat totals from the
client are trusted.

## Earned synergies

Each synergy is a single-rank upgrade, requiring deliberate prior
investments. It costs a normal level-up rather than being granted
automatically. This means the player chooses whether to complete a build
or pivot to a different bonus.

| Synergy | Prerequisites | Reward |
|---|---|---|
| Storm Circuit | Ricochet II + Echo I | Another +60 chain/volley reach and +2 additional targets |
| Lingering Curse | Persistence II + Expansion I | Another 6 ticks of field/trail duration; pulse cadence 3 rather than 4 ticks |
| Predator | Precision II + Power II | Critical multiplier becomes 1.8× |
| Fleet Footwork | Agility II + Momentum II | +12% additional damage dealt and 12% less damage taken while moving |
| Iron Wall | Guard II + Barrier II | Barrier recharge drops from 70 to 45 ticks |
| Berry Feast | Magnet II + Scavenger II | Heal 3 HP per 8 energy collected |
| Titan Slayer | Duelist II + Precision I | Another +18% damage to enraged Alphas |
| Elemental Control | Affliction II + Reach II | Another 6 ticks of slow, burn and exposure duration |

Examples:

* Electric Chain Surge: Ricochet, Echo, Storm Circuit and Reach. Large
  swarms become a resource, but a lone boss remains a threat.
* Fire Blaze Trail: Persistence, Expansion and Lingering Curse; Momentum
  and Agility support running routes that draw enemies through the trail.
* Fighting Counter Stance: Barrier, Guard, Iron Wall and Regrowth.
  Protects against occasional mistakes but does not prevent damage from
  being surrounded indefinitely.
* A boss hunter: Precision, Duelist and Titan Slayer, or Predator.
  Prioritises faster Alpha takedowns over crowd clearance.
* An economy build: Magnet, Scavenger and Berry Feast. Extra energy and
  healing require physically collecting energy, so routing remains useful.

Even where an upgrade could fit multiple builds it belongs to one draft
family, keeping the offers legible. The late-game generic repeatable
perks still give useful choices once specialist ranks are exhausted.

## Determinism and validation

The catalogue and stat/draft helpers are pure. The candidate set is filtered
for eligibility before the seeded weighted draft, which draws without
replacement and rejects stale V3 candidates. Legacy rank maps lead to
neutral V3 modifiers. The tests sweep all prerequisite combinations,
check archetype gates, rank and modifier caps, and verify repeatable
diverse drafts. The main game engine consumes these declarative modifiers,
using its deterministic seeded random stream for any chance-based events.
