# Mobile performance checks

## Every pull request

Open the Performance regression checks run in GitHub Actions. The summary compares each route with the checked-in gzip baseline. The browser test fails above a route limit. Check the gzip totals before updating any baseline. Keep the same account state, hydration window and compression level. Investigate a missing row in the test log.

The same run times a cold Explore launch, the first visit to Box and warm revisits on touch Chromium. These measurements include browser automation overhead. For latency decisions, use the [paired menu benchmark](testing.md) with matching builds, at least three pairs and the 10% plus 25 ms regression gate. CI also runs three mobile loops at twice the CPU cost, checks for page errors and logs heap, DOM and long task counters. Run the full 30-minute soak described in the testing guide for sustained memory checks.

## Physical iPhone benchmark

1. Use two isolated HTTPS builds and identical synthetic accounts with 160 Pokémon. Record the versions from /api/app-version, device model, iOS version, available storage, power mode, network and cache state. Use the same Wi-Fi, battery range and brightness. Start with a cool phone. Test Safari and the installed PWA separately.
2. Alternate baseline and candidate five times in each mode. Close the app before a cold run. Record launch to usable Explore, first tap to usable Box, then three warm Explore → Box → Inventory → Explore loops. Use a screen recording to count frames between touch feedback and usable content. Keep the same frame rate and discard recordings after extracting timings.
3. Scroll to the final Box row, inspect a card, dismiss it and switch tabs. Verify the previous card and filter return. Drag across a card and cancel. Confirm no accidental activation. Repeat with Reduce Motion enabled. Check navigation against the home indicator and try a Dex search with the keyboard open.
4. On a throttled connection, interrupt a synthetic reward claim. Reconnect and retry. Verify one receipt and one reward. Background a test battle for 30 seconds and resume. Check state, frame pacing, and any stuck overlays. Run a 30-minute session to check for app reloads, heating and declining responsiveness.
5. Record each journey's median in ms, candidate minus baseline, failed attempts and observed interaction issues. Investigate reproducible slowdowns above both 10% and 25 ms. Treat duplicate rewards, lost state and accidental actions as correctness failures. Keep authenticated traces and account details out of reports.

| Build | Device and mode | Journey | Runs | Median ms | Change ms | Failures |
| --- | --- | --- | ---: | ---: | ---: | --- |
| | | | | | | |

## Optional aggregate reports

Leave GAME_PERFORMANCE_SAMPLE_RATE unset to keep the existing switch. Without either setting sampling is disabled. A decimal fraction such as 0.01 selects approximately 1% of eligible shell mounts. Zero or an invalid value disables sampling. Use 1 only in an isolated fixture. Kid Mode and browser privacy signals remain excluded. CI restarts the local fixture with 100% sampling only for the reporting test.

Pipe a limited window of existing server log lines into **bun run perf:report**. Use one window per comparison with at most 100 versions. Only fixed histogram names, observation counts, version numbers and bucket bounds appear in the report. Never attach raw logs. A version identifies the server receiving a batch. Compare adjacent versions over similar traffic periods. Check observation counts before interpreting changes.

- openExplore includes startup. tabExplore, tabBox and tabInventory measure navigation through a paint opportunity after visible content. sync measures resource duration.
- interactionEvent includes browser-reported interaction events from 16 ms. longTask records supported long tasks. Browser support and thresholds affect coverage. Each observation is an event. Use a separate per-visit measurement for INP.
- battleFrame and tcgFrame measure animation frame intervals during up to ten seconds on entry or resume. Higher values mean slower frames. Background time is excluded.
- p50, p75 and p95 show bucket upper bounds. The last bucket means over 4,000 ms. Counts represent observations and can include many frames or events per player. Reproduce changes on a controlled device before attributing a cause.
