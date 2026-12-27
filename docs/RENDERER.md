# Port Aurora renderer

The main viewport renders a seeded model of a river city. Click an address to select its complex. Use **Focus building** for a closer view. The named pins are shortcuts into the same model.

## Camera

| Interaction | Result |
| --- | --- |
| Drag or one-finger drag | Orbit and tilt around the current point of interest |
| Shift-drag, right drag or middle drag | Pan across the city |
| Wheel, pinch or zoom buttons | Change camera distance |
| Top-down view | Look down over the model grid. Drag pans in this view |
| Reset camera | Return to the downtown composition |
| Cinematic view | Hide panels and orbit when motion is enabled |
| Toggle night | Switch between blue hour and nighttime lighting |

Camera movement and vehicle animation use wall time. Neither advances the simulation. Turning motion off suppresses automatic movement and uses instant camera transitions. Hidden documents skip rendering work.

## Reading the city

Each of the 144 simulated addresses represents a **complex**. Multiple buildings, trees and other details can share its ID. Selection uses ray intersections against simplified building and plot bounds. As a result, a cylinder's bounding corners or a nearby piece of pavement can also select that address. The surrounding city beyond these addresses adds visual context only. It has no residents or economic accounts.

The four bridges share the crossing columns in [the route graph](../src/sim/routes.ts). The visual grid bends along a river, with 140 scene units per block and another 260 across the channel. The simulation assigns 700 m and 1,300 m respectively. Screen distances and architectural heights are illustrative.

| Layer | Input per address | Low → high |
| --- | --- | --- |
| Traffic | Current daily route volume in vehicle equivalents | Slate → amber → red |
| Revenue | Current daily business revenue | Indigo → violet → mint |
| Occupancy | Residents or workers divided by capacity, zero for empty plots | Navy → teal → yellow |

The color parameter is the square root of the value divided by the greater of one and the maximum value on this map, with the division **inside** the square root. This emphasizes smaller flows. Legends are relative to the current view. Use the numeric values in the inspector when comparing across dates or universes. Cyan selection takes precedence over the underlying map color.

Traffic is an illustrative sample. Bus and car shapes move along streets beside a plot, with more samples in places with higher relative route volume. A street segment can stand for many model trips. The model counts road use by plot rather than recording exact lane positions or vehicle headways. Individual moving vehicles have no assigned drivers. At close range above Low quality, a sample of pedestrians walks along sidewalks. Their numbers depend on occupancy. They are anonymous. The citizen follow control focuses a modeled home or workplace. Window lights, water movement and street lighting are decorative.

## How it works

- [layout.ts](../src/city/layout.ts) creates the corridor, piers, road markings, transit shelters, cable and arch bridges, parks, residential blocks, factories and office towers. The architectural random stream is separate from household decisions. The same map seed and land uses reproduce the layout.
- [render.ts](../src/city/render.ts) batches related buildings into spatially grouped Three.js instanced meshes. Frustum culling excludes unseen groups. Lower-detail buildings extend into atmospheric haze. A multisampled color and depth cache preserves occlusion while cars move. A camera movement, changed layer, style or selection invalidates this cache.
- [shaders.ts](../src/city/shaders.ts) provides a mipmapped procedural window atlas, ground contact shade, warm lamp pools, distance haze and additive flares. A mirrored camera captures the skyline for a rippled reflection on the river. Lighting is stylized. The renderer uses approximate shadows and two art-directed times of day.
- [index.ts](../src/city/index.ts) handles interaction, marker projection, frame statistics and teardown. The app owns state and decides which world is active. The renderer consumes building records and does not write to the model.
- [fallback.ts](../src/city/fallback.ts) projects a subset of the geometry onto Canvas 2D if WebGL 2 is unavailable. It preserves the camera, building selection and data color overlays. Reflections, animated traffic and accurate depth occlusion require WebGL 2.

## Quality settings

| Preset | Pixel ratio cap | Relative traffic sample | Reflections | Fine geometry |
| --- | ---: | ---: | --- | --- |
| Low | 0.78 | 0.36 | Off | Off |
| Medium | 1.00 | 0.65 | On | Below 500 units of camera altitude |
| High | 1.35 | 1.00 | On | Below 1,150 units |
| Ultra | 2.00 | 1.45 | On | Always |

Below Ultra, camera movement can temporarily lower render resolution when frame rate falls. Ultra allows supersampling at standard display density. The renderer caps traffic at 3,500 visible samples. None of these options changes the number of simulated citizens.

## Reproduce a graphics measurement

With dependencies and the full Playwright Chromium browser installed, run `node benchmarks/render.mjs` from the repository root. Pass `--save` to replace [the local measurement](../benchmarks/render-windows.json). The script uses a temporary loopback Vite server and the installed Chromium channel. It closes both after measurement. The browser path defaults to `.local/browsers`.

The checked-in run used Windows 11, an i7-14650HX and an RTX 4060 Laptop GPU through ANGLE D3D11. The 1,920 × 1,080 viewport ran at device scale one and High quality. The simulation supplied the paused day-30 snapshot from the 5,000-resident delta map with seed 2049. Water and sampled road traffic continued moving.

| View | Median frames/s | Approximate interval at median | Draw calls at median |
| --- | ---: | ---: | ---: |
| Fixed camera | 60 | 16.7 ms | 4 |
| Orbit | 60 | 16.7 ms | 59 |

These are rounded frame submissions in five approximately one-second intervals per view after one warm-up interval each. Draw calls are sampled at the end of each interval. The first submission is logged separately. Its timer starts immediately before scene construction, after module imports and model generation. Frame interval is computed from the median rate. The harness excludes UI panels, worker updates, active simulation and video capture. It measures submission cadence, with browser scheduling limits, rather than GPU execution time or a maximum hardware frame rate. Headless shell builds can use a software rasterizer and run substantially slower.
