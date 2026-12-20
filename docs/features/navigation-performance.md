# Navigation performance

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

## Client-first menu experiment

Compared a local v0.69.157 standalone build and a client-first prototype on the same synthetic 390 × 844 touch Chromium setup with 90 ms latency, 10/3 Mbps network emulation, 2× CPU slowdown, and a player with 160 Pokémon and an unlocked binder. Both versions used the same locally bundled Nunito Sans font and ordinary Bun launcher. This small sample is directional, not a device measurement or a latency SLA. No additional eager loading or global Next cache policy was added to the release candidate.

The prototype retained initial server-rendered document loads, made authenticated in-app menu responses smaller, and fetched missing data through per-account SWR. Some first visits (notably Bag) improved, but warmed main tabs commonly picked up an additional route request. First Pokédex also took longer even though a warmed revisit improved. Artisan, MoveDex and AbilityDex did not show a consistent win. Carddex first entry looked promising, but this version did not establish a reliable improvement without a more careful pass on catalogue loading and binder deep links. We kept the existing routing and page reads rather than trade common warm navigation for uneven first-load gains.

For orientation, median tap-to-usable in the two broad runs was roughly 0.88 → 0.48 s on first Bag visit, 0.08 → 0.15 s on a warmed Bag revisit, and 0.54 → 0.94 s on first Pokédex visit. One run hit the existing sync rate limit during a long sequence of rapid switches, so the numbers are illustrative. They do not quantify a production speedup or a change to the startup time.

The smaller change uses native history for Trainer sections. `/game?section=…` stays shareable, back/forward continues to work, and section changes no longer request another Trainer server route. Data particular to a section may still be fetched. For normal successful catches, the server also returns the final quantities of spent and awarded items, including zero for a spent last item. The existing per-account receipt overlay gives Bag the confirmed amounts while other affected data reconciles normally. This is not a full client-owned game state: the server still decides outcomes and balances, and the transaction and idempotency rules are unchanged.

`scripts/benchmark-menu-navigation.cjs` exercises first and repeat visits to the main menus, Trainer sections and Dex pages on an isolated standalone build. Run it with `PROFILE=mobile SAMPLES=2 CHROME_PATH=/path/to/chromium`; use the synthetic fixture from `scripts/prepare-production-smoke.ts` and seed Pokémon plus a Deck Box and a binder. Use `ROLE=admin MENU_FILTER=trainer-events` to check the admin-only section separately. `scripts/compare-menu-benchmarks.cjs baseline.jsonl candidate.jsonl` reports usable-content timings, request counts, sample counts and rate-limit errors. Run the same settings against both builds, and compare traces rather than treating a single timing as proof.

## Verification

`e2e/pwa-startup.pw.ts` checks the launch screen at phone width, with Next's JavaScript held and external artwork unavailable. It also checks the bottom-centred Loading chip, reduced motion, dismissal at hydration and the CSS-only escape when app scripts stay stalled.

`e2e/navigation-feedback.pw.ts` checks keyboard activation, pending feedback, retained outgoing content, and desktop/mobile bounds. `e2e/scoped-sync.pw.ts` checks that a prefetched snapshot stays visible during a held refresh, then updates and survives a revisit without reverting to the older server snapshot. Run these alongside the existing PWA update tests.

Automatic prefetching is production-only: development browser checks do not establish production prefetch timings. On an isolated production build, wait for the complete prefetch response before clicking a main link: the screen should switch without a document request or click-time RSC wait. Repeat between Explore, Pokémon, Trainer and Open Bag; throttle a cold destination and confirm the outgoing page remains until it is ready. Check rapid section selection, catch/reward return, box pagination during refresh, auth loss, and takeover redirects. The optional `e2e/production-interactions.pw.ts` provides a populated-box fixture for this check.
