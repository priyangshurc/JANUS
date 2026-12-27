# Contributing

Use Node.js 22.12 or newer. From the project root on Windows, run `node scripts/launch-setup.mjs --browsers`, then `npm run dev`. Keep temporary files under the repository's ignored `.local` directory. See the [launch guide](docs/LAUNCH.md) for details.

1. Read [the architecture](ARCHITECTURE.md) and [model](docs/SIMULATION_MODEL.md). Keep simulation, rendering, presentation and experiment analysis separate.
2. Make a focused change. Preserve strict types, stable IDs and seed-indexed decisions. Update the model version and replay compatibility plan for behavioral changes. Add tests for accounting, timing and isolated histories.
3. Run `npm run format`, `npm test`, `npm run build` and `npm run test:e2e`. For native changes run `BUILD_JANUS.bat desktop` and `node scripts/package.mjs --verify` on Windows x64.
4. Inspect the changed screen on desktop and phone. Compare the fuel-crisis endpoints and check the console. Include the conditions and raw measurements for performance claims.
5. Keep private profiles, caches, downloaded tools and generated distributions out of Git. Include source and license information for new dependencies. Describe scientific assumptions and any limitations of new experiments.

The local release uses the [MIT license](LICENSE). Coordinate version changes and public release decisions with the maintainer.
