# Battle animation compatibility proof of concept

Visual-only, non-production prototype. The browser renderer samples parsed Pokemon Essentials v22 PBS animation text. The preview uses existing Pokeori backgrounds and sprites and the source pack's original particle graphics. No audio, Ruby scripts, remote code, combat logic, reward logic or production dependencies are loaded.

## Sources and scope

- [Essentials V22 Gen 9 Animation Pack](https://github.com/HazyCrazy/Essen-V22-Gen9-Animation-Pack), [Eevee Expo](https://www.eeveeexpo.com/resources/2048/). Sample files: Flamethrower, Quick Attack, Thunder Shock, Water Gun (Essentials, credited Dawn Bronze / Maruno as listed in the files), Dragon Pulse (Clara), Agility and Surf (Hazy Crazy). Preserve per-animation credits. The selected visual assets are now included in the catalogue with source attribution.
- The older v20/21 animation database is a different format. The separate non-executing importer in scripts/battle-animation-import decodes its fixed sprite-cell arrays into lazy browser files.
- Supported subset: Set/Move keyframes, frame selection, visibility, opacity, RGBA overlays, zoom/angle/flip, relative actor anchors, secondary layers, seeded straight/projectile/dampened/stationary emitters, tiled visual backgrounds, explicit opponent variants. Unsupported properties/scripts are flagged rather than executed. Particle physics and timing are approximate browser adaptations and require per-move inspection. The preview compresses animation duration to fit the game's pacing and simulates HP impact timings (no battle engine changes).
- The original preview is a standalone mobile-sized test harness, not the live battle scene. overlay-smoke.tsx exercises the actual overlay component using synthetic battle state. The live integration uses explicit resolved move IDs, actual actor and target anchors, existing presentation timing, and reduced-motion/fallback handling.

## Reproduce locally

Compile with bun build scripts/battle-animation-preview/preview.ts --target browser --outfile /path/to/preview/preview.js. Create a static test page with a 512x864 canvas and preview.js script. In that local-only directory supply the seven named PBS text files under sources/, corresponding original PNG graphics under sprites/, the Pokeori grassy-route.avif as background.avif, and matching Pokeori front/back sprites under pokemon/{front,back}/<id>.avif. See the preview source for exact IDs and asset mapping. Serve locally and wait for window.ready; call window.drawShot(index, elapsedSeconds) to render deterministic frames. No signed-in account or game state is needed.

Tests: bun test tests/battle-animation-compat.test.ts.
