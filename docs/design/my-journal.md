# Pokeori: My Journal
Implemented for Explore’s Dailies view in 0.69.41. Story checkpoints are based on `b3d12e3b`.

## What the player sees
The **My Journal** activity card appears at the top of **Explore → Dailies**. Its normal task button opens the shared task-style modal and shows one read-only entry in the trainer’s voice, with line breaks preserved. Both card and modal use the player’s chosen profile background and icon. Closing the modal returns to Dailies without completing anything. The card does not appear in normal region views or during the Saffron blackout takeover. There are no rewards, saved activity state, progress count, history, or notifications.

Before the first completed checkpoint: “First stop: Professor Oak’s lab in Pallet Town. I’ll find out what he has in mind.” Only use that fallback for a genuinely empty progress snapshot, not while data is loading.

## One ordered file
Mapping: `src/data/journal/journey-journal.ts`. The accompanying map contains data only: `{ taskId, message }`. Its order is the authored order, oldest first. It does not mutate state, register a new content type, introduce a migration, or add a second set of progression rules.

In `ExploreJournal`, derive the current note from the same `userData.completedTasks` used by Explore. Make a set of completed IDs and scan the authored map backwards for the first match. Use the existing game-data refresh rather than fetching separately; update the note from the latest snapshot. A late completion of an older task cannot roll the narrative back; a real save reset can. A missing completion simply means that row is skipped. Keep the card and its local dialog outside `filteredItems`, the availability evaluator and the activity start handler.

### Where the map deliberately stays simple
- **Celadon:** Tag Team opens one short entry with a line about each of the four leads. Leave the whole entry as written while the player follows them; no ticks, counters, hidden criteria or changing lines. The note tells the player to meet Choo again after all four, and completed Regroup replaces it.
- **Nugget Bridge / Fuji:** Wording works for either Rocket choice. The Fuji status advances on the shared debrief, not an outcome from the other branch.
- **Blackout / second Tower visit:** The journal returns after the timeline divergence. The poison pickup and Tower return can be done independently, so those notes only assert what their own checkpoint establishes. If both are done, the Tower note has precedence until a later checkpoint is reached; it does not imply the vial has been picked up.
- **Expeditions and minigames:** Use existing task checkpoints around them, not bespoke completion types. The Vermilion shrub is a reliable post-Cut checkpoint. New Bark’s first conversation is the next note after the crossing; winning the Surf game by itself does not rewrite the journal. No Elm meeting, identity reveal, or missing-item reveal is invented.
- **Safari:** The four clue notes track what the player has actually read and point towards the next habitat without announcing hidden discoveries. No changes to drop rates. The Chansey note distinguishes being given the egg from catching Chansey.
- Adding a note means adding one row against a durable, one-time story task. An existing invisible task marker is fine when completion means the player has already seen the beat; don't use an item drop, a daily, or a hidden condition as a shortcut. This is spoiler-safe in the UI, not a promise to conceal source assets from someone inspecting the public repository.

## Acceptance checks
1. Every mapped ID exists in the task registry, is unique and refers to a non-repeatable task; every message is nonblank. Guard map length/order only where story dependencies matter, rather than snapshotting all prose.
2. A fresh player gets the fallback; a progressed player gets their furthest matched checkpoint regardless of record ordering or completion dates. A save already in New Bark gets the New Bark entry when the player opens the card.
3. Completing Celadon’s leads out of order leaves the briefing unchanged until Regroup. Both routes through the Fuji memory converge on the same debrief note. The post-blackout poison and Tower notes are accurate in either completion order.
4. The Journal renders in Dailies even without any active daily activities. It is hidden when returning to the region and during the Saffron takeover. Test a narrow phone viewport: the normal task button opens the modal, the Celadon lines remain legible, and Escape or Back to Dailies closes it and returns focus to the card.
5. The New Bark note only shows after completing A Whole New World, and does not identify the stranger, mention the secret criterion or claim that Elm’s Lab has been reached.

## Sources
- [Explore rendering and existing takeover](https://github.com/aetheruk/pokeori/blob/b3d12e3b/src/components/game/features/explore/index.tsx#L410-L533)
- [Current game state](https://github.com/aetheruk/pokeori/blob/b3d12e3b/docs/current-game-state.md)
- [Celadon briefing and Regroup](https://github.com/aetheruk/pokeori/blob/b3d12e3b/src/data/tasks/entries/celadon-city.ts#L613-L680)
- [Fuchsia and Safari tasks](https://github.com/aetheruk/pokeori/blob/b3d12e3b/src/data/tasks/entries/safari-zone.ts)
- [New Bark handoff](https://github.com/aetheruk/pokeori/blob/b3d12e3b/src/data/tasks/entries/new-bark-town.ts)
