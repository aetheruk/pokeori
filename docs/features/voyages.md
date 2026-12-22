# Voyages System

Send Pokemon on timed voyages for rewards.

## Locations
- Route: `/game/voyages/*`
- Components: `src/components/game/voyages/`
- Data: `src/data/voyages/`
- Utilities: `src/utilities/voyages/`

## Features
- Select Pokemon for a voyage
- The voyage selection modal uses the current Explore user-data snapshot for both its Pokemon roster and reward preview. A transient snapshot without a Pokemon array is treated as an empty roster instead of crashing the page.
- Simultaneous Active Voyages come from Explorer level: 1 at Explorer 1, 2 at 22, 3 at 46, 4 at 71, and 5 at 93
- Voyage duration (1-24 hours)
- Rewards scale with Pokemon level/stats
- Risk of failure (low HP Pokemon)
- Claim rewards on completion
- Active voyage cards show the live countdown in their action button, which changes to “Check Results” when complete.

## Safari Zone: Release & Monitor

Rank 3 (Surveyor) of the Fuchsia Research Institute unlocks this repeatable three-hour voyage. Choose five reserve Pokémon whose recorded catch source is in the Safari Zone; the ball type and species mix do not matter. The standard Start Voyage action permanently removes the chosen Pokémon at launch, as stated in the shared voyage warning. A completed report always grants 50–100 Safari Notes (Institute XP) and 1,000 Researcher XP. Monitoring uses one standard voyage slot and shares the Explorer-level cap with every other voyage.
