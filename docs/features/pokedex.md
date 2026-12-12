# Pokedex Feature

Track Pokemon seen/caught status with research levels.

## Locations
- Route: `/game/pokedex/*`
- Components: `src/components/game/shared/PokemonSelectionList.tsx`
- Data: `src/data/pokemon/`
- Hook: `src/hooks/usePokedex.ts`
- Owned Pokemon collection: `src/collections/Pokemon.ts`

## Data Structure

Pokedex progress is stored as normalized `user-pokedex-entries` rows. Each row is keyed by user, species, and form; compound indexes keep collection and form lookups bounded as the catalog grows. The read layer exposes the familiar nested map:

```typescript
{
  "1": { // speciesId
    "1": { seen: true, caught: true, researchXp: 20, researchLevel: 1 }
  }
}
```

Release `0.1.1` includes a one-time rarity backfill in the performance-index migration so existing owned Pokemon do not require a full collection scan during normal game syncs.

## Features
- Play Again after a wild catch reuses the item selected before the previous encounter if another is available after entry costs. If it is out of stock, the encounter opens normally. Items used mid-encounter are not repeated.
- Standard capture encounters start at half the species catch rate (rounded down before the level modifier). Starting odds stay the same through level 15, fall smoothly to 50% of that value at level 60, and stay there above 60. Only the first Pallet orientation catch keeps a location boost. Alpha, barrier, and special ball rules still apply; the level penalty does not change per-answer gains.
- Filter by region, discovery state, and observed type, with an explicit result count and clear action.
- Search by visible name/form or National number. Undiscovered names, forms, types, traits, and ability data never participate in filtering or accessible labels.
- Records reveal progressively: undiscovered entries show only their number and silhouette; seen entries reveal identity, type, habitat, and appearance; caught entries reveal measurements, stats, forms, moves, and research.
- The responsive field-note inspector returns focus to the originating specimen tile when closed and remains a bottom sheet on touch layouts.
- Research level tracking per species/form, with automatic breakthroughs at 10, 50, 150, 350, and 1000 XP. Research rewards stop at 1000 XP (Level 5), and result summaries omit XP rewards for forms already at Level 5.
- Research levels unlock species-specific gameplay: level 1 battle moves and held items, level 2 release materials and Battle Observation stance reads, level 3 catch crystals, free escape, and Pokemon Powers, level 4 better IV behavior, raises the hidden ability roll from 5% to 10% when hidden abilities are globally unlocked, plus a 2% survival bond for the player's side only in PvE (both player sides in PvP), and level 5 shiny bonus. Releasing a Pokemon returns its held item before adding any candy, casing, or research-material release rewards.
- Pure level-based evolutions now also consume an Artisan-crafted Evolution Catalyst: the required catalyst tier is based on the evolution level band (0-20, 21-40, or 41+). Friendship, item, move, location, time, gender, and trade evolutions remain on their existing routes. Additional game-specific evolution rules are authored in the evolution generator and checked again by the server, including counter-based KOs/faints, party and companion requirements, exact level ranges, inventory quantities, and battle-earned levels.
- Nincada evolves to Ninjask at level 20 and also adds a Shedinja to the battle team when Nincada is on the team, an open slot exists, and the player owns a Poké Ball. Gimmighoul requires ownership of 999 Gimmighoul Coins; Galarian Yamask requires exactly level 49 and the Evolution Compass; Meltan uses Dense Liquid Metal.
- Maintenance note: if these Pokemon Research rank benefits change, update the Pewter School `pewter-school-pokemon-research-ranks` tutor text and the matching summary docs in the same change.
- Shiny/shadow status indicators
- The owned Pokemon detail modal capitalizes revealed natures and, once the Nature Module is owned, marks nature-boosted stats with a charcoal up arrow and nature-reduced stats with a red down arrow. Evolution previews capitalize the revealed evolved Pokemon name.
- A Pokémon with `nameLocked` has no rename action in its details; server-side nickname writes are blocked and evolution preserves its name. The Emperor is caught with the flag enabled. Older Emperor records are recognized by their encounter provenance, not their nickname, and pick up the stored flag on their next update.
- The original starter is protected by its acquisition source, not its current companion flag. It cannot be released, assigned to a consuming voyage, or handed over as an activity cost; it still counts for requirements that only ask the player to own it.
- Pokémon rewards can set a permanent release lock independently of the player's Box lock and the nickname lock. Mt. Moon's story Shadow Magikarp is protected from release and other permanent handovers, including copies acquired before the flag was added. Other Magikarp are unaffected.
- When a selection for release, a one-way voyage or a consuming task or activity includes a Legendary, Mythical or a Pokémon whose rarity is not Normal or Shadow, the game asks for a separate confirmation. Viewing or temporarily using a Pokémon does not trigger it.
- If a trainer already lost their starter, **Careless Trainer** in Pallet Town grants one new level 5 Pokémon of the originally chosen species and form. It uses their completed starter task, not the active companion, and does not restore the old Pokémon's stats or level. The replacement is protected as a first partner.
- Owned Pokemon evolution always rolls a fresh natural ability for the evolved form, including the normal hidden-ability chance.
- Move-based evolution requires the specific move in the Pokemon's saved assigned moves. Owning its TM or staging an unsaved loadout is insufficient. The detail panel names the required move under Battle Moves and shows the evolution action once all conditions are met; the server independently validates the persisted loadout. These branches no longer require or consume Charged TMs, do not consume the equipped move/TM, and do not require another level-up or an Evolution Catalyst. Existing form and other conditions still apply. Evolution data and its generator use the battle catalog's move slugs.
- Pokemon detail battle-move assignment includes a clear action so stale assigned moves can be removed even if the Pokemon can no longer legally select them.
- MoveDex exposes Get missing TMs below the Known moves filters. It checks the signed-in trainer's earned research rewards, restores missing eligible TMs, and refreshes inventory without leaving the page. The button disables while checking and reports recovered rewards, no missing rewards, or a failure.
- A Memory from Inventory → Training → Trainer grants the selected Pokémon form’s compatible, unowned Research TMs through level 3 (Innate), 4 (Powerful), or 5 (Ancestral). The standard reward screen lists the newly granted TM items. It does not alter Research XP, level, or other research rewards, does not consume a Memory if nothing would unlock, and follows the normal targeted-item rarity restrictions.
- The Pokémon Box shows a small TM badge on identified Pokémon if that form has a research TM the player hasn't unlocked and doesn't already own. It uses the same unlock rule as the Pokédex's TM unlock notes. Earned but missing TMs belong in MoveDex recovery, not this badge.
- Source species data includes `gender_rate` and `has_gender_differences`; newly obtained Pokemon store `gender` as `male`, `female`, or `genderless`. Legacy owned Pokemon without the field are treated as male in UI helpers.
- Female HOME and Gen V sprite variants from the bundled sprite manifest are used for owned/battle Pokemon when `gender` is `female` and a separate source sprite exists.
- Catch encounters, Field Observation spawns, and PVE battle enemies roll gender from source species rates before rendering, so female visual differences can appear during live encounters when a bundled female sprite exists.
- Pokedex detail entries do not track seen/caught by gender, but any seen or caught species with source `has_gender_differences` can toggle the displayed sprite between male and female forms.
- Seen Pokemon detail cards use habitat-specific background art for cave, forest, grassland, mountain, rare, rough terrain, sea, urban, and water's edge habitats. Unseen or unmapped entries use the generic Pokedex background.
- Sort by number, name, or research level without exposing concealed data.

## Hook Usage
```typescript
const { pokedex, isSeen, isCaught, getResearchLevel } = usePokedex()
```
