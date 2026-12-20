# Bun ahead-of-time compilation

The production container still starts the ordinary Bun standalone server. The
native compiler in Bun 1.5 is an opt-in experiment.

- Run `bun run build:aot`, or `bun run precompile:standalone` after a fresh
  `bun run build:standalone`. Build on the intended runtime platform.
- Supply the normal runtime environment explicitly and run `bun run start:aot`.
  Bun AOT does not load dotenv files by default.
- Keep the executable alongside the traced standalone files. The compile
  command leaves Next's Edge Open Graph renderer uncompiled because Bun 1.5.0
  fails to compile that dependency, and permits loading the remaining code
  from disk.
- Check auth, the Payload admin, health, static assets, and image optimisation.
  Compare cold startup and warmed requests with the ordinary standalone server
  on the same machine before changing the production entry point.
- Treat compiled executables and caches like the original build output: do
  not share builds produced with production secrets.
