# Lightning Seal Technical Overview

Independent graphics programming and VFX architecture review of **Lightning Seal** (Yıldırım Mührü). This package contains a byte-for-byte snapshot of the project sources and the existing Turkish project documentation. The source is the implementation under review. The English overview links each effect to its implementation and gives portable links to the audit evidence.

## 1. Complete project directory tree

```text
archive root/
├── .gitignore
├── AGENTS.md
├── index.html
├── lab.css
├── package-lock.json
├── package.json
├── RAPOR.md
├── server.mjs
├── SHA256SUMS.txt
├── TECHNICAL_OVERVIEW.md
├── docs/
│   └── vfx/
│       ├── PROCEDURAL_VFX_ARCHITECTURE.md
│       ├── SHADER_TECHNIQUES.md
│       ├── SMALL_MAGIC_RESEARCH.md
│       ├── VFX_QUALITY_STANDARD.md
│       ├── VFX_TESTING_GUIDE.md
│       └── YILDIRIM_GORSEL_INCELEME.md
├── evidence/
│   ├── benchmarks/
│   │   ├── initial-1440p.json
│   │   ├── previous-1080p.json
│   │   ├── previous-extra-validation.json
│   │   ├── rebuild-before-shadow-cache.json
│   │   ├── rebuild-fixed-stage-gpu.json
│   │   └── rebuild-reference-1080p.json
│   ├── comparisons/
│   │   ├── neutral-seven-stages.jpg
│   │   ├── recording-frames.jpg
│   │   └── reference-before-after.jpg
│   ├── recordings/
│   │   ├── before-ruins.webm
│   │   ├── final-neutral.webm
│   │   └── final-ruins.webm
│   ├── screenshots/
│   │   ├── after-neutral/
│   │   │   ├── 01-beklenti.png
│   │   │   ├── 02-birikim.png
│   │   │   ├── 03-tam-yuk.png
│   │   │   ├── 04-salim.png
│   │   │   ├── 05-temas.png
│   │   │   ├── 06-ikincil.png
│   │   │   ├── 07-sonum.png
│   │   │   ├── 08-temel-salim.png
│   │   │   ├── 09-gelismis-salim.png
│   │   │   └── 10-mobil-salim.png
│   │   ├── after-ruins/
│   │   │   ├── 01-beklenti.png
│   │   │   ├── 02-birikim.png
│   │   │   ├── 03-tam-yuk.png
│   │   │   ├── 04-salim.png
│   │   │   ├── 05-temas.png
│   │   │   ├── 06-ikincil.png
│   │   │   └── 07-sonum.png
│   │   └── before-ruins/
│   │       ├── 01-beklenti.png
│   │       ├── 02-birikim.png
│   │       ├── 03-tam-yuk.png
│   │       ├── 04-salim.png
│   │       ├── 05-temas.png
│   │       ├── 06-ikincil.png
│   │       ├── 07-sonum.png
│   │       └── 10-mobil-salim.png
│   └── small-magic/
│       ├── live-zeus-playtest.jpg
│       ├── mit-v2.2.1-sandbox.jpg
│       └── official-zeus-stage-review.jpg
├── lab/
│   ├── evaluation.js
│   ├── main.js
│   └── scene.js
├── licenses/
│   ├── playwright-core-LICENSE.txt
│   ├── playwright-core-NOTICE.txt
│   ├── small-magic-v2.2.1-LICENSE.txt
│   ├── THIRD_PARTY_NOTICES.md
│   ├── three-avbd-reference-LICENSE.txt
│   ├── three-avbd-reference-NOTICES.md
│   └── three-LICENSE.txt
├── tests/
│   └── browser.mjs
└── vfx/
    ├── advanced.js
    ├── composite.js
    ├── discharge.js
    ├── impact.js
    ├── lightning.js
    ├── pipeline.js
    └── primitives.js
```

The tree shows paths relative to the archive root. In the live workspace, the ZIP and its matching copy of this overview sit at the project root. The checksum manifest covers every archived file except the manifest itself. The existing Markdown reports contain some workstation-local evidence links. The links in this overview address the corresponding packaged evidence.

### Reproduce the review

Extract the ZIP and run `npm ci` followed by `npm run dev` from the extraction root. Use a WebGL2-capable Chromium browser. The package was developed and reviewed with Node 24 and a local Chrome installation. Open the [default Ruins laboratory](http://127.0.0.1:4173/) or the [neutral courtyard at Reference quality](http://127.0.0.1:4173/?scene=neutral&quality=reference). Hold and release Space or the pointer control to cast. The phase buttons and scrubber expose deterministic stage views. Camera orbit, exposure, render quality, baseline/enhanced output, lighting, bloom, and refraction are adjustable in the laboratory.

For a new, visible benchmark run, leave the server running in one shell and use the following in another.

```powershell
$env:LAB_HEADED = '1'
$env:LAB_SCENE = 'neutral'
$env:LAB_QUALITY = '3'
npm test
```

[The complete Playwright test](tests/browser.mjs) also accepts `LAB_URL`, `LAB_ARTIFACTS`, `CHROME_PATH`, and `LAB_VISUAL_ONLY=1`. By default, it writes new evidence to `artifacts/`. Existing measurements and recordings in this archive are historical review evidence. The benchmark suite records browser frame intervals, CPU submission time, query results when valid, renderer counts and replay/disposal checks. [Test guide](docs/vfx/VFX_TESTING_GUIDE.md)

## 2. Rendering pipeline

- [index.html](index.html) maps the bare `three` import to the locally served dependency and loads the laboratory entry point. [server.mjs](server.mjs) serves the page, styles, project ESM modules, and the Three.js browser module and core. It listens on loopback and defaults to port 4173.
- [lab/main.js](lab/main.js) owns the WebGL renderer, input and animation loop. A display frame advances the fixed simulation, selects quality, updates the scene and effect geometry, then renders once. The drawing buffer follows the CSS canvas and caps pixel ratio at 1.5. The laboratory controls set exposure, palette context, and quality independently of the simulation clock.
- [lab/scene.js](lab/scene.js) uses a perspective camera with a 39° vertical FOV and a 0.2–115 world-unit near/far range. Resize preserves composition by increasing the camera distance on narrow viewports. Each frame reconstructs the camera from the base pose and the orbit control, then applies the effect offset. The scenes share the camera and target semantics. The neutral courtyard adds a second environment. [lab/evaluation.js](lab/evaluation.js)
- In the enhanced route, `HdrPipeline.render` draws the environment layer to a full-size color/depth target. A fullscreen triangle transfers color and writes that depth into the combined target. The effect layer is then composited while sampling the separate opaque depth attachment. This avoids sampling a depth attachment while writing to it. A reduced bloom pass and final fullscreen output follow. Both 16-bit-float and eight-bit color target paths exist. [vfx/pipeline.js](vfx/pipeline.js)
- The baseline route uses the original arc primitives with a direct render or the depth-aware refraction pass when a valid on-screen shock requires it. The laboratory keeps the compositing routes selectable for controlled comparison. [vfx/lightning.js](vfx/lightning.js) · [vfx/composite.js](vfx/composite.js)

## 3. Spell execution lifecycle

| Stage | Runtime behavior |
| --- | --- |
| Idle / acquire | `LightningVfx.begin(config)` chooses an idle pooled cast. Default capacity is three. It copies world-space origin and aim, seeds the cast, and returns a release/cancel handle tied to a slot identifier. An exhausted pool returns an empty handle. |
| Charge | `FixedClock` uses 1/120 s steps. Live charge saturates at 1.45 s. The cast draws progressively energized altar arcs, runes and airborne particles, and increases cloud density and source illumination. |
| Release | `release()` resolves the aim through the host callback, clamps live charge to a minimum of 0.15, and preserves the accumulated charge clock for the weather. The 0.33 s phase reveals the leader along the seeded 3D graph and changes the endpoint to a resolved hit when present. |
| Impact | A single `onImpact({point, hit, charge, seed, elapsed})` callback fires on entry. Visual energy is distributed among the return channel, short pulse contributions at about 28 / 137 / 284 ms, ground conduction, lights, refraction, dust and debris. The impact phase runs for 0.47 s. |
| Decay / release slot | A further 1.65 s is available for conduction, scorch, haze and the optional flipbook. The slot then becomes idle. Cancel and reset hide effect groups and clear flash, shock and camera feedback. Disposal releases owned geometries, materials and render targets. |

`advance(dt)` changes time, while `update(dt, camera, drawingBufferHeight)` can advance and prepare drawing in a single API call. The lab advances fixed ticks then calls `update(0, ...)` to prepare one render. `seek()` produces a fixed phase snapshot without dispatching the live impact callback. The host supplies the collision result and owns any gameplay damage. The included host is a laboratory with a monolith and floor target. [vfx/lightning.js](vfx/lightning.js) · [lab/main.js](lab/main.js) · [lab/scene.js](lab/scene.js)

## 4. Shader architecture

All custom shaders are included as their original JavaScript template strings, shader string constants, or `onBeforeCompile` injections. The source files provide every vertex shader, fragment shader and shared GLSL helper. Three.js resolves its built-in shader chunks from the locked dependency.

| Source | Shader inventory and role |
| --- | --- |
| [vfx/primitives.js](vfx/primitives.js) | Shared 2D value noise. Baseline `ArcBatch` interpolates flow and a view-facing corona over indexed tubes. `Rune` projects seeded or synthesized stroke geometry with polar write and pulse masks. `ParticleField` includes point-sprite vertex simulation and the depth-aware material for streaks, chips and dust. |
| [vfx/discharge.js](vfx/discharge.js) | `PlasmaChannels` expands stored 3D graph tangents into view-space strips. The fragment shader uses across-strip profiles, derivative-sensitive core coverage, stage-dependent propagation and distinct core, skin and ion falloffs. |
| [vfx/advanced.js](vfx/advanced.js) | `flowGLSL` supplies 3D noise, FBM, domain warp and a finite-difference XZ curl field. `StormVolume` implements both storm and ground-dust modes. `RibbonField` evaluates parametric trajectories and renders velocity-aligned strips. |
| [vfx/impact.js](vfx/impact.js) | Ground fracture material combines dark char, an animated conductivity front and brief emissive recharge. The pressure material layers an irregular crest, wake and local plasma against world-oriented geometry. |
| [vfx/composite.js](vfx/composite.js) | Baseline shock ring, direct-render refraction composite, and the optional flipbook with atlas addressing and alpha-aware interpolation. |
| [vfx/pipeline.js](vfx/pipeline.js) | Shared depth-gated refraction GLSL, color/depth copy, thresholded bloom prefilter, output edge filtering, flash, color-space conversion and tone mapping. |
| [lab/scene.js](lab/scene.js) · [lab/evaluation.js](lab/evaluation.js) | Original sky and scar shaders, neutral sky and anchored ambient-occlusion shaders, and world-space material injections for stone grain, relief and roughness. |

The storm ray enters a local bounding box and stops at the box exit or reconstructed opaque surface. Its evolving density uses eroded macro shape, domain warp and layered value noise. A front-to-back transmittance integral accumulates directional and internal animated illumination. The directional-light term approximates occlusion with density probes. Ground dust uses the same ray intersection and compositing path with a separate shape, palette and spreading envelope. Reference mode budgets 58 storm samples and 42 dust samples.

## 5. Particle simulation architecture

- **Points.** `ParticleField` stores seeded attributes and draws up to 280 GPU points per cast. Charge uses a 68-point allocation before the quality multiplier. Each vertex calculates age from phase time and a seeded delay, then evaluates charge orbit or impact trajectories. Impact applies horizontal exponential drag, vertical gravity, a solved floor-hit time and an analytic bounce. Projected velocity aligns the streak mask. Enhanced mode adds a subset grounded near the target and suppresses sprite dust where volume dust is present. Soft particles compare linearized opaque and fragment depth. [vfx/primitives.js](vfx/primitives.js)
- **Ribbons.** `RibbonField` uses instanced strips with immutable seeds and a per-instance wake. It reconstructs positions from present and lagged times, adds planar curl variation, and uses view-space tangents to orient a thin tapered footprint. This representation avoids a per-frame CPU position history buffer. Quality limits the ribbon count to 22, 38 or 54. [vfx/advanced.js](vfx/advanced.js)
- **Rigid-looking visual debris.** The lab uses an instanced stone mesh driven on the CPU by seeded velocities, gravity, contact time, a bounce, drag, and spin. The monolith has a damped transform reaction. These are deterministic analytic visual trajectories. The impact hook is the integration point for a game physics solver. [lab/scene.js](lab/scene.js)
- **Atlases.** The optional EmberGen-style RGBA atlas validates dimensions against the supplied grid and the GPU limit. The shader samples neighboring frames with alpha-aware mixing. The importer owns the imported texture and releases it when replaced. The procedural effect works without an atlas. [lab/main.js](lab/main.js) · [vfx/composite.js](vfx/composite.js)

## 6. Lighting and post-processing pipeline

Three pooled point lights represent the source, direct contact and ground response. `LightningVfx.update` selects the strongest active cast for each light and the strongest shock for distortion. The short bounded post flash is separate from the scene lights. Sums of per-cast shake are clamped before the camera applies them. [vfx/lightning.js](vfx/lightning.js)

The neutral evaluation scene adds a directional key, hemisphere fill, PCF shadows and local occlusion under major props. It reuses the shadow map while the occluder pose is static, and invalidates it during changing impact poses or environment swaps. The richer material path adds world-space color, roughness and derivative bump variation. [lab/main.js](lab/main.js) · [lab/evaluation.js](lab/evaluation.js)

The enhanced pipeline first filters HDR highlights into a reduced target with thresholds and a capped source contribution. The final shader uses depth-gated refractive displacement, edge filtering, a localized bloom contribution, the bounded flash, ACES filmic tone mapping and display color conversion. The fallback retains depth-based effects in eight-bit color while the HDR bloom branch is disabled. In baseline mode, the legacy refraction pass shares the same projection and distortion functions. [vfx/pipeline.js](vfx/pipeline.js) · [vfx/composite.js](vfx/composite.js)

## 7. Techniques learned from Small Magic

- The MIT-tagged `stroke.js` builds spatial paths with forks attached to the trunk, keeps large bends coherent across restrikes and rotates strip width toward the view. Its core and halo have distinct analytic profiles. These are directly inspectable in the reference source. [Small Magic v2.2.1 stroke.js](https://github.com/alan313313/small-magic/blob/v2.2.1/src/stroke.js)
- The research also examined world-space fire fields, separate additive and occluding particle pools, overlapping explosion billows, density and distortion in Tornado and Singularity, time-based rune writing and layered composition. The MIT sandbox Tornado and Explosion were rendered locally. The current Zeus’s Spear sequence was studied from the public sandbox and official player. Its anticipation, fall of the main strike, scene illumination and delayed environmental response are visual observations. [Research with source references](docs/vfx/SMALL_MAGIC_RESEARCH.md) · [Official Zeus’s Spear demonstration](https://smallmagic.gg/spells/zeus-spear/)
- Patch describes breakable load-dependent welds, WebGPU body solving, and WebGL instanced drawing from read-back transforms. Attributing dust and fragments to an actual structural event gives the effect a causal link to the environment. [Patch destruction architecture](https://patch.gg/blog/threejs-destructible-buildings) · [three-avbd implementation](https://github.com/sbobyn/three-avbd)

## 8. Techniques implemented differently from Small Magic and the reasons

| Design choice in this project | Rationale and tradeoff |
| --- | --- |
| Preserve the existing short charge, release and contact contract | The reformulated discharge works with the laboratory’s existing inputs and callbacks. Its timing and target behavior stay available to existing callers. Zeus’s Spear’s playable sequence includes a separate planted wait and airborne move. [Official sequence](https://smallmagic.gg/spells/zeus-spear/) |
| Seeded CPU midpoint graph plus GPU strip extrusion and timed emissive profiles | Shared endpoints and stable seeded branches make replay and visual comparison reproducible. A fixed buffer bounds allocation lifetime and draw cost. The legacy tube path remains selectable for baseline use. |
| Eroded density field for storm and dust | Ray-marched transmittance and temporal density make the storm legible as a volume within the existing WebGL2 stack. Reference mode spends more pixel work on close review. |
| Dedicated opaque and combined targets | Volumes, soft particles and refraction can read stable scene depth alongside an existing forward Three.js scene. The cost is extra full-screen bandwidth and the bloom target. |
| Analytic environment response behind an impact hook | Seeded debris, crack decals and a reactive monolith provide reproducible laboratory evidence with a small dependency footprint. The host callback is the extension point for rigid-body or destruction integration. |
| Geometry-based runes, optional atlas | The default spell needs no external texture. Existing atlas users retain grid playback and interpolation through the compatibility adapter. |

## 9. Known visual limitations

- The lab shows one authored strike scale. The neutral courtyard has simple distant rocks and fixed ground silhouettes. The Ruins stage offers a darker comparison.
- The monolith reacts and sheds visual debris. Surface marks are time-limited overlays. Large-scale structural failure, persistent cratering and a reactive meadow are outside this laboratory’s current effect.
- Volumetric lighting is an approximation based on local density probes. At certain orbit angles, the cloud edge and aligned emissive strips can read as softer than the direct demonstration.
- The reference and this spell have different anticipation duration, camera framing, target scale and aftermath. The comparison sheet aligns equivalent semantic phases. The current result falls short of the reference in destruction scale and environmental reaction.

## 10. Current technical bottlenecks

The final historical benchmark used visible Chrome 158.0.8127.108 with an RTX 3060 through ANGLE / Direct3D 11, 1920 × 1080, HDR, and fixed Reference quality in the neutral courtyard. Live browser cadence and GPU query timing came from separate runs. The table reports P95 values in milliseconds.

| Stage | Live frame interval | Live CPU preparation and submission | Fixed-stage GPU query |
| --- | ---: | ---: | ---: |
| Idle | 6.1 | 0.9 | 4.39 |
| Charge | 12.2 | 1.1 | 7.67 |
| Release | 12.2 | 0.9 | 7.93 |
| Impact | 12.3 | 1.8 | 8.82 |
| Decay | 12.2 | 1.6 | 8.73 |

The active run had 1,253 sampled frames, with 33 intervals over 16.67 ms. P99 reached 18.2 ms in release, impact and decay. Fixed-stage timings cover the submitted render rather than isolating individual materials. The impact and decay stages place the greatest measured load on the GPU and contain overlapping storm/dust integration, blended particles, distorted output, and moving-debris shadows. Treat ray-march fill work, the full-size color/depth copy, and dynamic shadow passes as candidates for separate measurements. The data supports comparing phases. Material-level attribution requires separate measurements.

Static shadow reuse lowered the observed charge draw-call peak from 60 to 40 and idle from 53 to 33. Dynamic impacts still reached 64. The CPU has additional scaling risks when multiple casts rebuild geometry or drive concurrent transparent groups. The pooled API supports multiple casts, while the supplied live benchmark measures consecutive single-cast playback. The resized viewport test was a browser-layout test. Physical mobile and cross-device performance remain unmeasured.

- [Live benchmark](evidence/benchmarks/rebuild-reference-1080p.json) · [Revision before static-shadow reuse](evidence/benchmarks/rebuild-before-shadow-cache.json) · [Fixed-stage GPU captures](evidence/benchmarks/rebuild-fixed-stage-gpu.json)
- [Previous 1080p baseline](evidence/benchmarks/previous-1080p.json) · [Previous supplemental cleanup and fallback check](evidence/benchmarks/previous-extra-validation.json) · [Initial 1440p benchmark](evidence/benchmarks/initial-1440p.json)

## 11. Failed approaches and discarded implementations

| Approach reviewed | Observed issue | Current disposition |
| --- | --- | --- |
| Low, overlapping cloud lobes | The first rendered cloud resembled flattened discs and did not communicate connected volume. | Replaced by one eroded, animated density field with directional and internal lighting. |
| Thin zigzag tubes as the hero discharge | The channels read as exposed wires and the shot had weak internal density. | Enhanced mode uses hierarchical branching, near-trunk streams, leader propagation and return-stroke timing. The earlier tube primitive remains useful for secondary detail and baseline comparison. |
| A soft expanding ring as the main floor event | The early impact looked superficial, particularly through decay. | The current impact layers branching conductive fractures, an irregular pressure front, short local lighting and grounded volumetric dust. The simple shock ring remains in the baseline path. |
| Broad haze and frontal fill in the first neutral courtyard | The atmosphere washed out the stone contours and made the effect harder to evaluate. | The reviewed scene uses reduced fog and a side key so ground texture and shadow remain readable. |
| Refreshing the neutral shadow map every frame | Repeated draws occurred even when the occluder pose was static. | Cache the static map and update on environment or impact-pose changes. |
| Exact PNG byte equality across switched render paths | Repeated deterministic frames showed a one-code-value GPU rounding difference in the audited run. | Compare decoded pixels with a strict tolerance and retain the maximum and mean differences in the benchmark. |

[Earlier and final captures](evidence/comparisons/reference-before-after.jpg) provide the visual comparison. The dispositions identify the current shipping paths and the documented earlier experiments.

## 12. Exact source files for each visible layer

| Visible layer | Owner and entry points |
| --- | --- |
| Charge on the altar and advance into the cloud | [vfx/lightning.js](vfx/lightning.js) `LightningCast.chargeArcs` and charge branch of `draw`; [vfx/discharge.js](vfx/discharge.js) `PlasmaChannels.bake` and `set` for charge conduits. |
| Rune seals and write-on animation | [vfx/primitives.js](vfx/primitives.js) `runePositions`, `Rune`; [vfx/lightning.js](vfx/lightning.js) `outer`, `inner`, `seal` stage bindings. |
| Main leader, close channels, forks, sky return and restrikes | [vfx/discharge.js](vfx/discharge.js) `channel`, `streamAlong`, `PlasmaChannels`, `returnPulse`; [vfx/lightning.js](vfx/lightning.js) `resolve` and release/impact branches of `draw`. |
| Baseline lightning and secondary/residual arcs | [vfx/primitives.js](vfx/primitives.js) `ArcBatch`; [vfx/lightning.js](vfx/lightning.js) `discharge`, `impactArcs`, `residualArcs`. |
| Storm density, internal flashes and fading cloud | [vfx/advanced.js](vfx/advanced.js) `flowGLSL`, `StormVolume.set` and volume shader; [vfx/lightning.js](vfx/lightning.js) weather time and pulse controls. |
| Charge motes, impact sparks, chips and ember streaks | [vfx/primitives.js](vfx/primitives.js) `ParticleField`; [vfx/advanced.js](vfx/advanced.js) `RibbonField`. |
| Ground-hugging dust | [vfx/advanced.js](vfx/advanced.js) `StormVolume.setDust`; [vfx/lightning.js](vfx/lightning.js) impact age and dust binding. |
| Glowing fractures, char and expanding pressure front | [vfx/impact.js](vfx/impact.js) `GroundDischarge.bake`, `set`; [vfx/composite.js](vfx/composite.js) `ShockRing` for baseline. |
| Refraction, halo, flare and exposure | [vfx/pipeline.js](vfx/pipeline.js) `ProjectedShock`, `distortionGLSL`, `HdrPipeline`; [vfx/composite.js](vfx/composite.js) `RefractionPass`; [lab/main.js](lab/main.js) ACES configuration and exposure. |
| Source, impact and ground illumination | [vfx/lightning.js](vfx/lightning.js) `LightningVfx.update`, pooled point lights and shared flash. |
| Target motion, visible stone debris and contact | [lab/scene.js](lab/scene.js) `resolveHit`, `displayImpact`; [lab/main.js](lab/main.js) consumes `onImpact`. |
| Courtyard / Ruins background, ground materials and shadows | [lab/evaluation.js](lab/evaluation.js) `createEvaluation`, `weatheredStone`, `anchoredOcclusion`; [lab/scene.js](lab/scene.js) `sky`, `stone`, `setEnvironment`; [lab/main.js](lab/main.js) shadow invalidation. |
| Camera framing and feedback | [lab/scene.js](lab/scene.js) camera construction, `resize`, `update`; [vfx/lightning.js](vfx/lightning.js) feedback clamp; [lab/main.js](lab/main.js) orbit, shift, motion preferences. |
| Optional RGBA flipbooks | [vfx/composite.js](vfx/composite.js) `emberGenAtlas`, `Flipbook`; [lab/main.js](lab/main.js) `syncAtlas`, `clearAtlas` and file upload. |
| Laboratory controls, phase capture and recordings | [index.html](index.html), [lab.css](lab.css), [lab/main.js](lab/main.js), [tests/browser.mjs](tests/browser.mjs). |

### Evidence and license navigation

- [Three-way comparison from anticipation through decay](evidence/comparisons/reference-before-after.jpg) · [Neutral courtyard phase sheet](evidence/comparisons/neutral-seven-stages.jpg) · [Decoded recording comparison](evidence/comparisons/recording-frames.jpg)
- [Before recording, Ruins](evidence/recordings/before-ruins.webm) · [Final recording, Ruins](evidence/recordings/final-ruins.webm) · [Final recording, neutral courtyard](evidence/recordings/final-neutral.webm)
- [Final visual report](docs/vfx/YILDIRIM_GORSEL_INCELEME.md) · [Small Magic research](docs/vfx/SMALL_MAGIC_RESEARCH.md) · [License and attribution index](licenses/THIRD_PARTY_NOTICES.md) · [File hashes](SHA256SUMS.txt)
