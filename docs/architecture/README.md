# Architecture Overview

System design and runtime architecture for Pokeori.

## Documents

- [Tech Stack](tech-stack.md) — Runtime, Next.js 16, Payload CMS 3, MongoDB, Redis, Tailwind 4, Biome, and Playwright CI.
- [State Management & Sync](state-management.md) — Server-seeded `GameShell`, `useGameAccountStore`, `GameDomainGate`, scoped delta sync, domain invalidation, and Redis sessions.
- [Database Schema](database-schema.md) — Payload CMS MongoDB collections, idempotency receipts, and access patterns.
- [Folder Structure](folder-structure.md) — Repository directory layout.

## Related Canonical Guides

- [Design System](../design/design-system.md) — Live tokens, typography, and shared UI primitives.
- [Performance Runbook](../development/performance-runbook.md) — CI JS budgets (`e2e/production-js-budgets.json`) and profiling.
- [Economy Integrity](../features/economy-integrity.md) — Action locks, rate limits, and idempotency receipts.
- [Navigation Performance](../features/navigation-performance.md) — Tab switching, prefetching, and payload tiering.
