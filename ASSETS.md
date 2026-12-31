# Asset register

## Roads and street furniture (roads)
| Asset | Source | Licence |
|---|---|---|
| site/assets/road_*.webp: asphalt, cracks, oil, flaking, zigzag pavers, chequered tiles, concrete, soil, litter, noises (grey) | art/road_tex.py (numpy) | own work |
| site/assets/road.bin: electric poles, transformer, street lamp, signal masts and heads, bus shelter, manhole cover, rubble (`_1` = light variants) | art/road_props.py (Blender) | own work |

Rebuild: `python3 art/road_tex.py && python3 art/road_props.py`
## Vehicles (site/assets/veh.bin)
| Asset | Source | Licence |
|---|---|---|
| bike_* (commuter, street, classic, sport, naked, police kit), car_* , glass_*, auto, erick, bus_*, truck, load_*, tempo, tractor, cycle, rick, scooter, taxi, wheel_* | modelled in art/veh_*.py (Blender as a Python module), fictional designs | own work |
| man_* (drivers and riders of traffic) | MakeHuman base mesh and targets, from the npm package `ara3d-data`; posed and dressed in art/veh_people.py | CC0 1.0 |

Round 8 (own work, no new sources): five car bodies (hatch, sedan, mpv, jeep, amb = round taxi saloon) replace the three old ones; rider plates in site/js/vehart.js.

Rebuild: `python3 art/veh_build.py` (needs `bpy`, and the MakeHuman data at PEOPLE_SRC, see art/veh_mh.py). The pack is gzipped and delta coded; site/js/vehicles.js unpacks it.
## Roadside props
Round 3 (own work, same sources): drum, bins, benchsteel rebuilt in art/prop_parts*.py; bus stop in art/road_props.py; see-through middle cars, buses and trucks in art/veh_cars.py and art/veh_heavy.py; asphalt grain in art/road_tex.py (ONLY=asphalt); far window bays and rain stains in art/build_sprites.py.
| Asset | Source | Licence |
|---|---|---|
| site/assets/props.bin (about 80 parts, 3 levels of detail each: carts, stalls, food, containers, furniture, machines, building material, street furniture, parked bicycle/motorcycle/scooter, panipuri cart, hut, shrine) | own work: `python3 art/prop_build.py` (art/prop_core.py, prop_parts.py, prop_parts2.py, prop_parts3.py) | project's own |

No outside models, textures or brand names. The pack is gzipped; `assets.js` unpacks it. `python3 art/prop_build.py look out.jpg cart kiosk:1` renders single parts.
## Animals
| Asset | Source | Licence |
|---|---|---|
| animals.bin: cow_0..2, dog_0..2, goat_0..2 (skinned meshes) | own work, sculpted in code: art/animal_lib.py, animal_rig.py, animal_cow.py, animal_dog.py, animal_goat.py | project's own |
| animals_coat.webp (hair, folds, occlusion), animals_mask.webp (dark points, pale parts, hair or bare skin) | own work, painted by the same scripts | project's own |

Rebuild everything: `python3 art/animal_build.py` (needs bpy, scikit-image, scipy, pillow).
## Trees, vegetation, ground (agent 4)
| Asset | Source | Licence |
|---|---|---|
| site/assets/trees.bin: 14 tree and palm kinds (31 individuals), shrubs, agave, gneiss boulders, tree guard | art/tree_models.py (own work, Blender for the stones) | own |
| site/assets/trees_leaf.webp, trees_leaf_n.webp: leaf sprays, grasses, fronds, litter | art/tree_leaves.py (own leaf meshes, rendered in Blender Cycles) | own |
| grass, soil, rock and bark layers | procedural, site/js/surface.js | own |

Rebuild: `python3 art/tree_leaves.py && python3 art/tree_models.py` Round 3: leaf sprays are planned from evenly spaced tips, and the small copies of the sheet are sharpened (same licence, own work).
## People (art/people_*.py -> site/assets/people.bin, people.webp, people_n.webp)
| Asset | Source | Licence |
| --- | --- | --- |
| Bodies, faces, skin, eyes, brows, lashes, hair, shoes; shirt, T-shirt, striped shirt, jacket, blouse, jeans, trousers | MakeHuman data, from the npm package `ara3d-data` (base mesh, targets, proxies, textures), re-shaped, re-posed, re-coloured and baked into one atlas; third-party marks removed | CC0 1.0 |
| Saree and pallu, kurta, kameez, salwar, dhoti, lungi, vest cut, dupatta, shawl, gamchha, sandals, bangles, backpack, gloves, boots, full-face helmet, police cap, cloth textures | made here in Python | own work |
Riders (rider, rider2 with college bag, rider3 in a T-shirt, police) wear the same CC0 base garments with folds, seams and wear computed in art/people_fold.py; helmet, bag, boots and gloves are our own.

Rounds 4-5 (own work, no new sources): finger poses, painted face contrast and eye picture in art/people_rig.py and art/people_build.py; car trim, bus roofs and tied luggage in art/veh_cars.py and art/veh_heavy.py.

Rebuild: `python3 art/people_build.py` (set PEOPLE_SRC to the package's `assets/` folder).

