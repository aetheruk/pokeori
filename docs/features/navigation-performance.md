# Navigation performance

## Unified snapshot consistency (0.69.181)

The shell's server-rendered core snapshot contains only account and story fields. A newer core read is merged into the normalized account store by its hydration effect; it must not replace the assembled route snapshot before that effect runs. Main tab gates require the actual context snapshot to be the same account's assembled store snapshot, with all required domains loaded and the appropriate Pokémon payload tier. A missing collection is not treated as an empty one. Warm tabs retain their already loaded domains during core refreshes, while an account change or cold tab waits for its required data.

The synthetic React regression in `tests/phase8-render.test.ts` exercises the real unified provider, gate and Explore catalog hook with a newer core snapshot, then a different account and a delayed domain fetch. It verifies no missing-task crash, no extra sync on a warm refresh, and no rendering of the previous account's tasks.

## Opening the installed app

The game layout streams a lightweight Ditto splash on a cold open or update reload. Its artwork is part of the initial HTML, so it does not need the service worker, image optimizer or another download. The game shell dismisses it on mount, independently of nested route data or account refresh. The splash does not disable the page or intercept input. CSS removes the overlay after eight seconds even if JavaScript has not loaded; a still-pending server fallback then offers a plain Reload link. In-game tab switches and foreground syncs do not show it. Reduced motion uses a static sprite.

Image cache reads have a short deadline before falling back to the original network request. Fast cache hits still reuse downloaded artwork and a cold worker can look up the manifest in the background. This removes one possible source of artwork stalls, but does not establish what caused the reported real-device delay.

## Explore and recovery (0.69.147)

Explore renders from its authenticated route snapshot without waiting for Active Events. The account-keyed event feed refreshes separately through the authenticated, private/no-store GET `/api/game/events`, so a slow event read does not occupy the browser's Server Action queue. The announcements card appears after the ordinary activities; event-specific activities still appear in their assigned areas. If the feed fails, keep its last successful data and offer Retry events. Existing actions still validate current eligibility and claim windows on the server. A saved Explore location is not corrected while event availability is unknown, since the area may only exist during the event.

Explore skips the daily-refresh action when the existing snapshot shows Dailies are locked or already refreshed for this UTC day. The server keeps its own eligibility, lock and day checks. Only the latest mobile tab selection displays its pending highlight, even when multiple route requests overlap. The shared browser error boundary wraps route content instead of navigation, and stale-but-usable route data shows a local refresh retry rather than blanking a tab. This does not enable offline game actions or change server validation.

The second pass computes Explore's unlocked catalog once per snapshot, instead of scanning it separately for the region selector and cards. Shop and Voyage dialogs load when opened. Explore remembers the scroll position of each visited area in the current document, keyed by player and area, without storing any game data on disk.

The Pokémon Box uses an independent authenticated read for browsing and pagination. It leaves the current box usable during a switch and only commits the most recent selection. Failed reads keep existing cards and offer a retry rather than making the box look empty. A late page or initial refresh cannot replace a newer box selection. The main game cache is isolated per signed-in player, and the shared inventory store clears when that identity changes.

The Shop returns confirmed wallet and affected item quantities with the successful transaction receipt. Visible state uses those absolute values before revalidating inventory, shop stock, and egg counts, without invalidating every route. A read that started before the receipt cannot overwrite it merely by finishing later. The browser never subtracts estimated balances. A transport interruption offers retry with the original purchase ID, including if the shop is reopened in the same app session; server validation and idempotency still determine the result.

Use `e2e/event-card.pw.ts` and `e2e/scoped-sync.pw.ts` to hold and fail the optional feed and scoped refresh independently. The opt-in `e2e/navigation-timings.pw.ts` records cold Explore open, first switch to a populated box, and repeat visits on the isolated standalone player fixture. Compare the same fixture/build configuration and mobile network settings before interpreting timing differences. The attached JSON is a browser diagnostic, not a real-iPhone measurement, p95, or new CI latency limit. The synthetic mobile tests also cover scroll restoration, overlapping box reads, and a stale refresh arriving after a confirmed purchase. Production and physical-device timings are not implied by the synthetic runs.

## Mobile refinement (0.69.46)

On mobile, a pending destination gets a subtle, immediate highlight with no animation. The current tab remains semantically current until the route commits; the desktop delay and existing touch-intent prefetch policy are unchanged. We do not preload all six authenticated pages on startup.

The previous 0.69.46 implementation resolved the event card before rendering Explore. 0.69.147 moves that read off the critical path while still avoiding the player/participation queries when the published schedule is empty.

Unreleased 0.42.21 uses full-page Link prefetching for the five primary destinations (Trainer, Explore, Pokémon, Artisan, Dex) and Trainer's Open Bag link. Next.js prepares their server-rendered content and client modules before the player selects them. A completed, valid prefetch can render without waiting for a route request on click. Prefetching adds background server work and downloads; it is limited to these dashboard links, rather than all activity links.

Trainer, Explore, Pokémon, Artisan, Dex, and Inventory no longer have route-level `loading.tsx` boundaries. On a cold transition, React keeps the outgoing screen visible until the destination is ready. The shared navigation remains interactive and another selection can interrupt the transition. A `useLinkStatus` descendant on primary links and Open Bag adds a delayed status dot without moving labels or changing the active route early. Feedback respects reduced motion. Direct URL visits still need their initial server render. MoveDex, AbilityDex, Pokédex, Carddex, and encounter-specific loading states remain unchanged.

Full prefetches use Next's existing browser-memory Router Cache (default full-prefetch lifetime: five minutes); no shared server cache or experimental cache settings are enabled. `UserProvider` displays the freshest available server/client snapshot and revalidates its scoped SWR data on entry. Existing data is not reported as loading during this refresh. This prevents a prefetched page from remaining stale until the periodic five-minute sync, including scopes that were unmounted when rewards were earned. SWR still deduplicates requests for five seconds, and existing action invalidation remains in place.

The Pokémon box has its own first-page/egg/roster/count payload outside scoped SWR. It refreshes on mount while retaining the initial grid. An in-flight refresh is ignored after unmount or if the player has changed boxes, paginated, or edited that snapshot, so it cannot replace their newer local state. Server actions remain authoritative for costs, ownership, rewards, and gates. Background reconciliation means an older prefetched value can be visible briefly; it does not guarantee live cross-device consistency.

This removes avoidable navigation waits and skeleton flashes, not database execution time. Initial visits still wait for request-specific CSP and layout authentication/story checks. Cold routes, slow networks, expired prefetches, and cache invalidation can still require a request.

## Cache Components assessment

Do not enable `cacheComponents` or `partialPrefetching` as a configuration-only change. The frontend reads a fresh CSP nonce from request headers; Next.js documents nonce-based CSP as incompatible with PPR static shells. The app also has Payload admin routes, dynamic route exports, authenticated data and timed game effects that need a dedicated migration and state-preservation audit. Existing static game catalogs are already module data, so wrapping them in a remote cache adds no useful retrieval saving.

References: [Next.js navigation](https://nextjs.org/docs/app/getting-started/linking-and-navigating), [nonce CSP limitations](https://nextjs.org/docs/app/guides/content-security-policy), and the installed Next.js migration/partial-prefetching guides under `node_modules/next/dist/docs/01-app/02-guides/`.

## Measured menu architecture

Keep the existing Next routes and account-scoped client state. The full client-first prototype helped a few first visits but made common revisits wait on the network again. The retained approach keeps URLs and back/forward, reuses the user row already read by request authentication, and defers optional UI. Initial Box JavaScript fell from 918 kB to 777 kB in the local standalone browser diagnostic, rather than shifting that work onto startup. The inspector is fetched on demand. Trainer section changes stay in the current route, and successful ordinary catches return confirmed item quantities rather than estimating them in the browser.

- Friends reads the list and incoming requests together through a private authenticated GET, outside the Server Action queue. Returning to the section can show that player's last successful view while it refreshes. The endpoint rechecks account/Kid Mode policy; denied reads cannot display the cached list. Friend changes still use the existing transactional actions.
- Explore starts its ordinary egg count alongside its other independent reads outside transactions. The count and number of queries are unchanged. Bag downloads the TM/HM compatibility panel only when opened and defers its owned-form lookup to that panel.
- `POKEORI_PUBLIC_TRAINER_COUNTS_CACHE=true` is an optional, default-off Redis experiment. It caches only public display counts (cards, Pokédex seen/caught) for 24 seconds. Auth and permissions, relationships, party, balances, unlocks and sessions remain live. Cache reads have a short deadline; misses and failures fall back to MongoDB. In a local fixture with six mature synthetic trainers, median summary assembly was 118 ms without the cache and 6 ms on hits, with 3 vs. 1 Payload collection reads. This is not a page-load measurement. Keep the flag off until realistic traffic shows a useful hit rate and adequate Redis memory headroom.

## Navigation and client-state quick wins (0.69.161)

- `GameLayout` now projects its already-authenticated user and Saffron takeover state into `GameShell`'s `core` `UserProvider`, avoiding a redundant cold-start `/api/game/sync?scope=core` request and populating navigation wallet/avatar state on initial render. On RSC-managed routes, the outer `core` provider suppresses duplicate focus/interval syncs while inner scoped providers propagate account updates back to `core`.
- `UserProvider` and `PokemonList` gate immediate mount revalidation on snapshot freshness (`readStartedAt` / `snapshotAt` within 5 seconds): freshly rendered click-time RSC payloads seed SWR cache without firing a duplicate `/api/game/sync` or `/api/game/box?initial=1` request, while older prefetched payloads still render immediately and reconcile in the background.
- Desktop sidebar links mirror mobile hover/focus intent prefetching without adding startup preloads.
- `AudioContext` is split into memoized actions (`useAudioActions`) and playback state so area music transitions do not re-render `GameNavigation` or `ExploreList`.
- `checkRequirement` lazily indexes `RequirementData` arrays per snapshot via `WeakMap` and caches `Intl.DateTimeFormat` per time zone; `src/data/items` exports an O(1) `getItemById` map used by Inventory, Artisan, and Pokémon Box.
- `TrainerDashboard` statically imports its default `TrainerLeveling` tab, `ExploreList` defers closed PVP/DailyRefresh/EggHatch/Rival dialogs behind `lazy()` + `Suspense`, and `usePersistentState` caches hydrated keys in session memory to eliminate the Pallet Town default flash on Explore revisits.

## Unified normalized domain store and non-blocking main tabs (0.69.162)

- Added `useGameAccountStore` (`src/app/(frontend)/store/game-account-store.ts`) as the single account-scoped client store in `GameShell`, normalized by domain (`inventory`, `pokedex`, `tcg`, `abilityDex`, `sketchedMoves`, `completedTasks`, activity results, `shopPurchases`, `pokemon`, `ordinaryEggCount`, `activeExpedition`, `rivalTrainer`, `weather`) plus confirmed mutation receipts, Pokémon Box page/roster cache, and session-only tab UI filters. `GameAccountCache` resets the store on account change so accounts never inherit prior state.
- Extended `GET /api/game/sync` with `?domains=<comma-separated-keys>&pokemonPayload=<tier>` alongside backward-compatible `?scope=...`, so tabs fetch only missing or dirty domains rather than re-downloading overlapping snapshots.
- Converted the six main navigational routes (`/game`, `/game/inventory`, `/game/explore`, `/game/pokemon`, `/game/artisan`, `/game/dex`) to non-blocking `GameDomainGate` client shells sharing `GameShell`'s unified `UserProvider`. Switching between visited tabs or tabs with overlapping domains renders immediately from memory with zero blocking RSC DB reads, while dirty domains and stale Pokémon Box caches reconcile silently in the background.
- Preserved Pokémon Box selection/pagination/roster, Inventory pocket/search filters, and Artisan category filters in session store state across tab switches.

## Payload, bundle, and invalidation cuts (0.69.163)

- Split held-item ability suppression out of `src/utilities/battle/abilities.ts` into a zero-dependency helper (`src/utilities/battle/held-item-suppression.ts`) so `src/utilities/requirements/index.ts` no longer pulls ~2 MB of full move, TM, and ability catalogs into Explore, Inventory, Artisan, and mini-game client bundles.
- Added wire compaction (`compactExplorePokemonForWire` in `src/utilities/pokemon/explore-wire-compact.ts`) for `pokemonPayload: 'explore'` responses in `getGameUserData`, stripping default-false booleans, empty optional fields, default `'normal'` rarity (when no legacy rarity flag is present), and zero-valued EV entries while keeping explicit `identified: false` and all requirement/rarity semantics intact.
- Precomputed `/game/dex` (`TrainerCollection`) catalog totals, form-ID arrays, MoveDex item IDs, and activity name lookups once on the server (`src/utilities/dex/collection-summary.ts`), removing ~6.8 MB of static battle, game, location, Pokémon, TCG, move, and ability catalogs from the `/game/dex` client bundle.
- Tightened `refreshUser()` calls across Trainer, Inventory, Artisan, Pokémon Box, and Explore modals to pass explicit `GameDataKeys[]` invalidation scopes, and removed redundant `revalidatePath` calls for the six client-store-managed main tabs while preserving `revalidatePath` on RSC-backed sub-routes (`/game/tcg`, `/game/pokedex`, `/game/movedex`, `/game/battles/encounter`, etc.).

## Dex sub-routes, intent warming, bundle cuts, and battle engine (0.69.164)

- Migrated `/game/pokedex`, `/game/movedex`, and `/game/abilitydex` onto non-blocking `GameDomainGate` shells sharing `GameShell`'s unified account store, eliminating blocking RSC DB reads when navigating from `/game/dex` into specimen indexes.
- Added `deriveInvalidatedDomainsFromRewardSummary` (`src/utilities/rewards/invalidation.ts`) so Explore task completions, voyages, expeditions, spirit channeling, and Pokémon dialogs delta-sync only the domains actually affected by consumed criteria and granted rewards, and pruned redundant `/game/explore`, `/game/pokemon`, `/game/inventory`, `/game/pokedex`, and `/game/movedex` `revalidatePath` calls.
- Added deduplicated `prefetchPokemonBox()` and `prefetchRouteIntent()` helpers to `useGameAccountStore`, warming missing domains and the initial Pokémon Box payload on hover/focus/touch-start in `GameNavigation` and `/game/dex` collection cards and joining in-flight prefetches on `PokemonList` mount.
- Removed the unused `export * from './overworld-sprites'` re-export (732 kB JSON) from `src/data/games/index.ts`, lazy-loaded `criteria-mapping` in `ArtisanPanel` (~4.9 MB of Explore catalogs removed from `/game/artisan`), lazy-loaded `TaskEnterDialog` and `TaskExitDialog` in Explore, and removed the dead 1.2 MB `@/data/tasks` static import from `battle-interface.tsx` and `useBattleManager.ts`.
- Optimized battle engine and shared catalog hot paths: indexed `getPokemonSpecies`, `getPokemonForm`, `getSpeciesIdForForm`, `getHeldItemDefinition`, `getBattleById`, and Explore/criteria lookups to O(1) Maps, switched `BattleInterface`, `useBattleManager`, and `useExploreActions` to `useAudioActions()`, parallelized battle move inventory/sketched-move DB reads via `Promise.all`, and skipped unnecessary replay-eligibility DB queries at the end of Chronicle and non-event dynamic battles.

## Reward DB lazy loading, audio isolation, and catalog indexing (0.69.165)

- Converted `grantRewards()` (`src/utilities/rewards/reward-logic.ts`) from six unconditional upfront MongoDB collection reads (`pokemon` up to 1,000 docs, `inventory`, `pokedex`, `completedTasks`, `tcg`, `activityStats`) to on-demand lazy loaders gated by reward type and `analyzeRequirements()`, with roll-first short-circuiting in `hasPendingRandomEventAsync()` and conditional Mom Bank task lookups (only when Pokédollars are awarded). Routine item, currency, and XP rewards now skip up to five or all six unrelated collection queries per settlement while preserving transaction safety and `WeakMap` requirement-snapshot cache correctness.
- Removed the static 1.2 MB `@/data/tasks` catalog import from `src/components/game/shared/reward-mapping.tsx` (injecting `getTaskDef: getTaskById` only from Explore callers) and from `src/app/(frontend)/game/locations/encounter/encounter-client.tsx` (deferring the legacy task exit-modal fallback to a dynamic import), keeping `/game/artisan`, research requests, and wild encounters free of the full task catalog.
- Switched all remaining 31 action-only components and hooks (`RewardResultOverlay`, `useGameMusic`, `useArcadeSession`, `encounter-client`, and 27 mini-games) from `useAudio()` to `useAudioActions()`, leaving reactive `useAudio()` subscriptions strictly on `trainer-settings.tsx` and `cry-recognition.tsx`.
- Added O(1) static catalog indexes (`getTaskById`, `getLocationById`, `getGameById`, `getItemByMoveId` / `itemsByMoveId`) and wired them into move/item display, Explore hooks and modals, Pokémon Details Dialog, and game/inventory/Pokémon server actions.

Use `scripts/benchmark-paired-menus.cjs` to alternate two local standalone origins under identical mobile emulation and `scripts/compare-paired-menus.cjs` to compare results. Never aim the harness at production or use a real player fixture.

## Verification

`e2e/pwa-startup.pw.ts` checks the launch screen at phone width, with Next's JavaScript held and external artwork unavailable. It also checks the bottom-centred Loading chip, reduced motion, dismissal at hydration and the CSS-only escape when app scripts stay stalled.

`e2e/navigation-feedback.pw.ts` checks keyboard activation, pending feedback, retained outgoing content, and desktop/mobile bounds. `e2e/scoped-sync.pw.ts` checks that a prefetched snapshot stays visible during a held refresh, then updates and survives a revisit without reverting to the older server snapshot. Run these alongside the existing PWA update tests.

Automatic prefetching is production-only: development browser checks do not establish production prefetch timings. On an isolated production build, wait for the complete prefetch response before clicking a main link: the screen should switch without a document request or click-time RSC wait. Repeat between Explore, Pokémon, Trainer and Open Bag; throttle a cold destination and confirm the outgoing page remains until it is ready. Check rapid section selection, catch/reward return, box pagination during refresh, auth loss, and takeover redirects. The optional `e2e/production-interactions.pw.ts` provides a populated-box fixture for this check.

## Phase 6 (0.69.167)

Battle and capture returns refresh affected domains plus reward dependencies. Invalidations detach earlier reads. Speculative failures stay local unless a foreground caller joined the request. Focus refreshes skip snapshots younger than one minute. Battle Continue waits for cleanup and allows retry.

## Phase 7 (0.69.168)

Explore uses a generated task index and loads dialogue and reward definitions on selection. Run `bun scripts/generate-explore-tasks.ts` after editing task cards, visibility or criteria. Live event and daily definitions stay intact. Card anchors augment pixel scroll restoration. Server activity lookups resolve one indexed base and eligible event content.

## Phase 8 (0.69.169)

Actions, navigation, snapshots and collection data have independent subscriptions under both providers. The Bag and Box share inventory indexes by snapshot identity. Direct Box visits warm the roster alongside missing domains.

## Phase 9 (0.69.170)

Explore domain reads negotiate collection revisions. Numeric entries copy existing rows by index and omissions represent removals. The server still reads authoritative ownership and eligibility on every sync. A process-local cache retains only row digests and indices for up to 50,000 rows or 250 trainers. Missing, expired or mismatched revisions receive a full snapshot. Other Pokémon projections and older clients keep the original format.

## Phase 10 (0.69.171)

See the performance checks in the testing guide for synthetic collection sizes, mobile navigation sampling and route script budgets.

### Isolated Chromium results

The 0.69.171 standalone build passed the enforced CSP and script checks on 11 routes with no page errors. The empty-player Run sample measured 759,036 compressed script bytes, exceeding the historical 641,024-byte limit. The updated ceiling records current behaviour and leaves this size increase visible for investigation. No direct before/after speed comparison was made.

With 160 synthetic Pokémon, desktop Box rendered 18 cards initially and exposed all 160 after scrolling. The inspector returned focus on Escape. There were no sync reads on a fresh revisit. One 60 ms long task occurred during scrolling.

Three mobile samples used 390 × 844 touch Chromium, 2× CPU slowdown, 90 ms latency, 10 Mbps down and 3 Mbps up. Median warm tap-to-usable times were 84 ms for Inventory, 189 ms for Box and 251 ms for Explore. Box and Inventory had zero tracked app requests during all warm samples. Explore still issued route requests. The median cold Explore open took 2,440 ms. These are local harness observations including readiness detection. They do not predict field percentiles.

## Phase 11 (0.69.173)

Explore uses generated card data for non-task activities and loads complete definitions for inspectors and direct actions. Rebuild both indexes with bun run generate:explore. Live event cards retain their own definitions. The region and area indexes follow the unlocked snapshot. Task completion and inventory checks reuse results only for the same immutable domain array.

## Phase 12 (0.69.174)

Six arcade games use the authenticated route's fresh, unplayed round once. Old, mismatched, custom and resumed sessions still call the restore action. Checkpoints, reset and settlement are unchanged. These games request the core account scope and defer the result UI. Selecting a game warms its local backdrop.

## Phase 13 (0.69.175)

Each successful Pokémon write changes a private row revision. Negotiated Explore syncs with a warm base read a narrow ownership manifest, then read details only for new or revised rows. Releases, transfers and hidden fusion partners disappear by omission. The manifest still scales with collection size. Existing per-species ownership indexes remain in use. A missing revision base, changed ownership during the read, unsupported hooks or legacy defaults use the complete read path. Maintenance scripts writing outside Payload must update updatedAt or restart the game process to discard cached bases.

## Phase 14 (0.69.176)

TCG PvP polls return an unchanged marker for matching participant, match ID and revision. Ordinary non-expired reads avoid the mutation lock. Expired matches are re-read and resolved under lock. Standard battles compare the same turn fingerprint on the server. Both games and matchmaking pause polling while hidden and reconcile on foreground. Requests are single-flight with capped backoff.

## Phase 15 (0.69.177)

The Box lets the browser skip painting offscreen grid cells without removing focus targets. Arcade frame callbacks stop in hidden documents. Side-scroller image reuse is bounded and failed loads can retry. Disabled audio releases effects and pending cries. PvP countdown updates stay within the clock and resume from the absolute deadline.

## Phase 16 (0.69.178)

Pull requests check the phase tests, types and standalone script budgets using disposable loopback services. Explore and Run have tighter limits after the catalogue and arcade changes.

Optional first-party performance sampling is off by default. Set GAME_PERFORMANCE_SAMPLING=true on the server to sample about 1% of eligible shell mounts. Kid Mode, Do Not Track and Global Privacy Control are excluded. The server rechecks authentication and Kid Mode. Batches contain fixed histograms and the server adds its build version. The game logger omits account and device identifiers, typed input, URLs and exact timings. Use the existing server log retention policy. No new database records or analytics provider are required.

Sum counts by version and metric before deriving percentiles. Each index is the first matching inclusive upper bound in milliseconds (16, 25, 50, 100, 200, 300, 500, 1000, 2000, 4000, then overflow). Batches flush after 60 seconds or on hide and can be dropped. Open Explore includes document startup. The three tab timers run from click through content readiness and a paint opportunity. Sync measures resource duration. Arcade setup covers round initialisation after the monitor loads. Battle frame intervals cover the first ten seconds on entry or resume. Long tasks and interaction event durations depend on browser support. Event Timing has a 16 ms floor and is not a page-level INP measurement.

## Phase 17 (0.69.183)

The unified account store plans foreground refreshes, invalidations and route readiness from the same domain metadata. Only a matching assembled snapshot can enter a ready route. A fuller Pokémon request joining a smaller read waits for the additional detail. Changing accounts aborts outstanding domain reads and fences late responses by generation.

## Phase 18 (0.69.184)

Per-account menu state retains Dex searches, filters and virtual list offsets for this session. Inventory, Artisan and Box restore the clicked card relative to the viewport, falling back to the saved position if the card disappears. MoveDex and AbilityDex details follow browser history and resolve only against the visible collection. Switching accounts resets the menu cache.

## Phase 19 (0.69.185)

Explore checks form types, legendary status and game routes against a generated summary. Rebuild it with bun run generate:explore whenever species or games change. VS Seeker eligibility and preview rewards load without trainer generation, held item and battle catalogues. Reward components and conversation sprites load when shown. Live events and active daily tasks retain precedence over static cards. Visibility still evaluates global requirements and overrides before region filtering so cross-region unlocks remain valid.

## Phase 20 (0.69.186)

The TCG engine dispatches to nine set-family modules with type-only engine dependencies. Both sides use the same attack allowance and turn progression. The visual board module handles targets, damage previews, cloned animation state, status and promotion. The server session module shares lock timing, release and state loading while preserving the existing keys, timeouts, ownership checks and action boundary.

## Phase 21 (0.69.187)

Touch scroll guards now cover the Explore list, Box and Dex lists. Card press feedback respects reduced motion and the mobile navigation reserves space for the home indicator. Slow Explore actions show a delayed status. Cached menus show connection loss and retain their last data. A manual retry after an interrupted voyage or expedition claim reuses the action ID for that run. The server remains authoritative and no action is replayed automatically. The regular Box loads reward screens only for a result, and loads item validation only when selecting a Pokémon for an item. Research badges use the compact TM index.

## Phase 22 (0.69.188)

The PR performance check now publishes route budgets and touch navigation timings in the Actions summary. The isolated fixture also exercises opt-in reporting and a short mobile soak. See [mobile benchmarking](../development/mobile-performance.md) for the real-device protocol and how to compare versioned histograms. Production sampling remains off by default.

## Phase 23 (0.69.189)

- Gated `loadStoryTasks()` and `storyState` derivation in `getGameUserData()` on `storyState` or `completedTasks` being requested (while preserving `storyState` on scope-based `getGameRouteDataForUser` reads), eliminating redundant `user-task-progress` MongoDB queries on single-domain delta syncs and server-action eligibility reads.
- Migrated `/game/tcg` (Carddex) onto non-blocking `GameDomainGate` (the final Dex sub-route), pruned its 6 redundant `revalidatePath('/game/tcg')` calls, and wired `useMenuScroll`, `useScrollClickGuard`, and `[content-visibility:auto]` for mobile UX parity with Pokédex, MoveDex, and AbilityDex.
- Cut heavy static catalog leaks across core routes: split lightweight `trainer-gender.ts` away from `overworld-sprites` (749 KB follower JSON) for Trainer Home (`/game`) and `validators.ts`; extracted the Pokédex species detail card (`pokedex-species-card.tsx`) behind `lazy()` and moved research level thresholds into `tm-progress.ts` (severing 1.7 MB moves and 280 KB items from initial `/game/pokedex`); split pure `isPokemonTargetedInventoryItem` into `item-target-check.ts` (severing 3.2 MB of moves, abilities, and Pokémon data from `/game/inventory`) and deferred `RewardResultOverlay`, `StampCardInventoryModal`, and `ScratchCardModal` in Inventory and Artisan alongside `[content-visibility:auto]`; resolved active battle metadata (`BattleResultMeta`) and encounter `locationMeta` server-side so `BattleInterface` and `EncounterClient` no longer bundle `@/data/battles`, `trainer-result-dialogue.ts`, or `@/data/locations`.
- Raised `usePlayerEvents` SWR `dedupingInterval` to 30 seconds to match its refresh cadence and prevent redundant `/api/game/events` requests on warm Explore revisits, parallelized independent Redis and chronicle/expedition reads in `encounter/actions/init.ts`, and converted remaining linear `allGames.find` / `items.find` / `locations.find` scans across encounter, battle, and mini-game server actions to O(1) indexed getters.

## Phase 24 (0.69.190)

- Severed remaining multi-megabyte transitive catalog leaks from client routes: extracted pure `getPokemonImageUrl` into `src/utilities/pokemon/image-url.ts` (zero `pokemonData` dependency), moved `getResearchXpForLevel` and `FIELD_OBSERVATION_RESEARCH_XP_UNLOCKS` into `src/utilities/research/tm-progress.ts`, removed the `./guide` barrel re-export from `src/data/skills/index.ts`, removed the `user-state` (`@/data/games`, 3.1 MB) import from `src/utilities/pokemon/abilitydex.ts`, and fixed type-only `RewardSummary` import in `inventory-list.tsx`.
- Precomputed compact `MoveDexSummaryEntry` and `AbilityDexSummaryEntry` rows on the server in `/game/movedex/page.tsx` and `/game/abilitydex/page.tsx` and lazy-loaded their detail/learner drawers (`movedex-detail-panel.tsx`, `abilitydex-learner-list.tsx`) inside `<Suspense>`, removing `@/data/moves`, `@/data/items`, `@/data/abilities`, `@/data/pokemon-data`, and `@/data/games` from their initial client chunks.
- Extracted `SkillModalContent` into lazy-loaded `src/components/game/trainer/skill-modal-content.tsx` so Trainer Home (`/game`) no longer eagerly imports `data/skills/guide.ts` (items + artisan catalogs), and replaced `reward-mapping.tsx` in `ArtisanPanel` with a lightweight local mapper so `/game/artisan` no longer bundles `pokemonData`, `@/data/user`, or `@/data/guilds`.
- Migrated `src/app/(frontend)/game/games/[gameType]/page.tsx` (the final blocking route) off `GameRouteDataBoundary` onto `GameDomainGate` + lightweight `checkUserAuth()`, retired `GameRouteDataBoundary.tsx`, and removed the stale `hasNestedScopedProvider` check in `GameShell`.
- Added `/game/tcg` to `e2e/production-csp.pw.ts` and `e2e/production-js-budgets.json` and ratcheted CI compressed script budgets to lock in Phase 23–24 gains.

## Phase 25 (0.69.191)

- Polished `GameNavigation` so the Dex item remains highlighted on `/game/pokedex`, `/game/movedex`, `/game/abilitydex`, and `/game/tcg`, unified desktop sidebar iconography onto the same bespoke illustrated skill/trainer sprites used on mobile, and added a crisp top ochre active indicator bar on mobile navigation items.
- Enhanced `DexPageShell` with header sprite emblems, a prefetched `Collections` breadcrumb link back to `/game/dex`, and removed the nested `<main>` landmark inside `GameShell`. Migrated Pokédex onto `DexPageShell`, standardized MoveDex, AbilityDex, `EncounterItemPicker`, and `TrainerSearch` onto `PremiumSearch`, migrated `PokemonDetailsDialog`'s Active Box picker to `PremiumSelect`, consolidated `SecondaryControlBar` responsive ordering via `responsiveOrder`, and aligned Dex Hub and Pokémon Box header styling.
- Upgraded legacy holdout modals and Trainer sub-tabs: switched `DailyRefreshModal` from `bg-white` to `bg-game-surface`, upgraded `UseItemDialog` to `ResponsivePanel` + lazy `RewardResultOverlay`, upgraded `MysteryGift` to the `relic-gold` sprite + lazy `RewardResultOverlay` + unified store `refreshUser()`, and unified loading/empty/error surfaces across `TrainerSearch`, `FriendsList`, and `HighScores` via `GamePanelState`.


