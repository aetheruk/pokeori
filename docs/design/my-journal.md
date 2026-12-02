# Pokeori: My Journal
Design and first-pass copy for main at `b3d12e3b` (0.69.40). No game files changed.

## What the player sees
Put a single **My Journal** activity-style button at the top of the Explore content area, above the grid. Give it the same visual weight as Explore’s persistent utility cards, with a book icon and the short subtitle “A note on where I left off.” Show it in every *normal* Explore view, regardless of region, location, filters or whether the grid has any activities. It is not a task, an event roll, a tab, or a reward. Leave any Resume Expedition controls intact.

Clicking opens a read-only dialog titled **My Journal** with the current entry, written in the trainer’s voice. Keep the journal out of the forced Saffron blackout takeover and close it if the takeover starts while it is open. Use the existing dialog and focus behaviour: keyboard activation, Escape to close, focus back to the button when it still exists, and scrollable text at narrow widths. Preserve paragraph breaks and line breaks in the message. No automatic pop-ups, unread dots, history, objectives checklist, new navigation, or player-written notes in v1. No percentage complete.

Before the first completed checkpoint: “First stop: Professor Oak’s lab in Pallet Town. I’ll find out what he has in mind.” Only use that fallback for a genuinely empty progress snapshot, not while data is loading.

## One ordered file
Suggested repo path: `src/data/journal/journey-journal.ts`. The accompanying map contains data only: `{ taskId, message }`. Its order is the authored order, oldest first. It does not mutate state, register a new content type, introduce a migration, or add a second set of progression rules.

In `ExploreListContent`, derive the current note from the same `userData.completedTasks` used by Explore. Make a set of completed IDs and scan the authored map backwards for the first match. Use the existing game-data refresh rather than fetching separately; update the note from the latest snapshot. A late completion of an older task cannot roll the narrative back; a real save reset can. A missing completion simply means that row is skipped. Keep the journal button and dialog outside `filteredItems`, the availability evaluator and the activity start handler.

### Where the map deliberately stays simple
- **Celadon:** Tag Team opens one short entry with a line about each of the four leads. Leave the whole entry as written while the player follows them; no ticks, counters, hidden criteria or changing lines. The note tells the player to meet Choo again after all four, and completed Regroup replaces it.
- **Nugget Bridge / Fuji:** Wording works for either Rocket choice. The Fuji status advances on the shared debrief, not an outcome from the other branch.
- **Blackout / second Tower visit:** The journal returns after the timeline divergence. The poison pickup and Tower return can be done independently, so those notes only assert what their own checkpoint establishes. If both are done, the Tower note has precedence until a later checkpoint is reached; it does not imply the vial has been picked up.
- **Expeditions and minigames:** Use existing task checkpoints around them, not bespoke completion types. The Vermilion shrub is a reliable post-Cut checkpoint. New Bark’s first conversation is the next note after the crossing; winning the Surf game by itself does not rewrite the journal. No Elm meeting, identity reveal, or missing-item reveal is invented.
- **Safari:** The four clue notes track what the player has actually read and point towards the next habitat without announcing hidden discoveries. No changes to drop rates. The Chansey note distinguishes being given the egg from catching Chansey.
- Adding a note means adding one row against a durable, one-time story task. An existing invisible task marker is fine when completion means the player has already seen the beat; don't use an item drop, a daily, or a hidden condition as a shortcut. This is spoiler-safe in the UI, not a promise to conceal source assets from someone inspecting the public repository.

## Acceptance checks
1. Every mapped ID exists in the task registry, is unique and refers to a non-repeatable task; every message is nonblank. Guard map length/order only where story dependencies matter, rather than snapshotting all prose.
2. A fresh player gets the fallback; a progressed player gets their furthest matched checkpoint regardless of record ordering or completion dates. A save already in New Bark gets the New Bark entry on first open.
3. Completing Celadon’s leads out of order leaves the briefing unchanged until Regroup. Both routes through the Fuji memory converge on the same debrief note. The post-blackout poison and Tower notes are accurate in either completion order.
4. The Journal remains visible after changing region, area or filtering to an empty Explore view, but is hidden during the Saffron takeover. Test a narrow phone viewport and keyboard opening and closing.
5. The New Bark note only shows after completing A Whole New World, and does not identify the stranger, mention the secret criterion or claim that Elm’s Lab has been reached.

## Sources
- [Explore rendering and existing takeover](https://github.com/aetheruk/pokeori/blob/b3d12e3b/src/components/game/features/explore/index.tsx#L410-L533)
- [Current game state](https://github.com/aetheruk/pokeori/blob/b3d12e3b/docs/current-game-state.md)
- [Celadon briefing and Regroup](https://github.com/aetheruk/pokeori/blob/b3d12e3b/src/data/tasks/entries/celadon-city.ts#L613-L680)
- [Fuchsia and Safari tasks](https://github.com/aetheruk/pokeori/blob/b3d12e3b/src/data/tasks/entries/safari-zone.ts)
- [New Bark handoff](https://github.com/aetheruk/pokeori/blob/b3d12e3b/src/data/tasks/entries/new-bark-town.ts)
