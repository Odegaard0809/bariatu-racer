# Bariatu Racer 6.0.0: graphics report

**Decision: APPROVED PENDING TECHNICAL CHECKS.** The visual gate is passed. All automatic tests are passed. One check is open: the real frame rate on a real phone and a real desktop graphics chip, which the development machine cannot measure (it has no graphics chip).

## Judge's record
Each review was done by a new judge that had made none of the work, from the same 30 views of the running game (High). Scores were written before the judge opened any earlier report.

| Review | Score | Decision |
|---|---:|---|
| Original game (5.4.0) | 4.19 | Rejected |
| 1 | 5.60 | Rejected |
| 2 | 6.27 | Rejected |
| 3 | 6.44 | Rejected |
| 4 | 6.90 | Rejected |
| 5 | 6.88 | Rejected |
| 6 | 6.96 | Rejected |
| 7 | 6.98 | Rejected |
| 8 | **7.02** | Visual gate passed |

**The margin is thin.** The last judge says it is smaller than normal judging error, and that another fair judge could land just below 7.0. The target of 8 is not reached. The last four scores lie between 6.88 and 7.02.

| Category | Weight | Original | Final |
|---|---:|---:|---:|
| Motorcycles and vehicles | 15 | 4.3 | 7.1 |
| Roads and streets | 15 | 5.2 | 7.1 |
| Buildings | 12 | 4.8 | 7.3 |
| Trees and vegetation | 10 | 3.6 | 6.7 |
| People | 10 | 2.6 | 6.4 |
| Animals and street life | 8 | 1.8 | 6.7 |
| Roadside props | 7 | 4.2 | 7.2 |
| Lighting and atmosphere | 15 | 5.4 | 7.3 |
| Coherence | 8 | 4.0 | 7.1 |

- **Strengths:** low sun, rain, shopfronts with Hindi signs, fruit cart, tea stall, kerbs, autos.
- **Weaknesses:** people stiff and plain-faced close up; tree crowns see-through; midday light flat; rider dark at night; asphalt speckle even; player's bike too clean; shop names repeat.
- **Condition set by the judge:** the car underside, broken in review 7, was not in its pictures. Checked afterwards on five cars, the auto and the school bus, low and close, front and rear: clean.

## What each specialist did
| Specialist | Improved | Assets | Still limited |
|---|---|---|---|
| Vehicles | Five bike styles, five cars, autos, buses, truck, tempo, tractor, scooters; lamps, glass, dirt, number plate for each rival | `veh.bin` | Paint too clean, cars a little generic |
| Roads | Asphalt, cracks, trenches, manholes, kerbs, pavers, poles, wires, lamps, signals. Road layout and heights unchanged | `road_*.webp`, `road.bin` | Speckle even in midday sun |
| Buildings | Indian shop rows, balconies, shutters, tanks, AC units, signs, back walls | `build.*` | Blank side walls, repeated names |
| Trees | 14 kinds, 31 individuals, grass, shrubs, far trees; automatic check for loose leaves | `trees*` | Thin crowns |
| People | Skinned bodies, saris, kurtas, faces, hands, walking and standing poses, riders | `people.*` | Stiff close up |
| Animals | Zebu with seven standing habits, dogs, goats | `animals.*` | Smooth hide, simple eyes |
| Props | About 80 parts: carts, stalls, bins, furniture | `props.bin` | Shop dummies look odd |
| Lighting | Sky, clouds, haze, two shadow layers, lamp pools, wet roads, reflections | code only | Midday flat, no clear headlight pool |
| Engine | Instancing, three levels of detail, streaming, shared materials, phone versions of every shader | code only | High is heavier than before |

## Technical
Frame cost on a software renderer. It compares versions; it is **not** a frame rate.

| | Before | After | Change |
|---|---:|---:|---:|
| Phone (Medium), day / night / rain | 558 / 516 / 549 ms | 581 / 597 / 571 ms | +4 / +16 / +4% |
| Desktop (High), day / night / rain | 731 / 652 / 784 ms | 1285 / 1271 / 1235 ms | +76 / +95 / +58% |
| Draw calls, phone, day | 207 | 187 | fewer |
| Draw calls, desktop, day | 240 | 279 | more |

- **Trade-off:** High and Ultra are clearly heavier. With quality on Auto the game lowers its resolution, then its quality, if a device is slow (tested by simulation).
- **Triangles on High:** about 2 to 3.3 million in the test views. Picture and model files: 14.8 MB, loaded once.
- **Browsers:** needs WebGL 2. Tested in Chromium only; Safari and Firefox not tested on this version.

| Test | Result |
|---|---|
| Collision and route data against the server's | Identical, all routes, both directions |
| 9 routes and 5 challenges driven automatically | No errors, no missing street |
| Multiplayer, 3 players with phone lag, line drop, refresh, host leaving | 23 of 23, twice |
| Phone upright and sideways, Low, Medium, offline file | No errors |
