# PokeGrab

A standalone, offline Three.js crane demo. It never signs into PokeOri, charges tokens, grants inventory items, or changes the paid Celadon UFO Catcher. The production image excludes `tools/`.

## Play

From the repository root, run `bun install --frozen-lockfile` and `bun run pokegrab`. Open `tools/pokegrab/dist/PokeGrab.html` in a WebGL 2 browser. The single file includes the game's item sprites, fonts and runtime libraries. No server or database is required.

Drag on the glass, use the joystick, or press the arrow keys or WASD. Move up to travel towards the back of the cabinet. Press **DROP** or Space to grab. A capsule scores when it drops through the front-left chute. Clear the tray to restock with **PLAY**.

## Physics and testing

Each round settles 46 capsules in two batches. Cannon simulates the spheres at 120 steps per simulated second. A motor drives the carriage. A palm collider and 15 contact pads follow the same joints as the three visible fingers. Collisions and friction determine whether a capsule stays in the claw. The pads approximate the working surfaces. Upper linkages and decorative trim have no colliders.

Run `bun test tests/pokegrab.test.js` to check the offline build, pile generation, contact, displacement, catches, slips, misses, repeat input and scoring. Pass a seed as the second `Cabinet` constructor argument to reproduce a layout.

The 16 item designs come from `public/sprites/items`. Library and font licenses in `notices/` are included in the HTML.
