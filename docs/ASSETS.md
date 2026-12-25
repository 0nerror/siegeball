# Siegeball prototype 3D asset kit (legacy)

**IMPORTANT:** The approved production character artwork is now in [ILLUSTRATED-ASSETS.md](ILLUSTRATED-ASSETS.md) and `public/assets/illustrated/`. The toy-like GLB athletes and old rendered portraits/title are retained only as legacy prototypes; do not use them in final gameplay. Arena GLBs are greybox templates requiring art polish.

Original assets made for this game. See `public/assets/manifest.json` for exact paths, sizes, checksums and GLB feature counts.

## Scale and orientation
All GLB files are glTF 2.0 binary, Y-up in Three.js. The 3D athlete's forward direction is +Z. Their feet rest close to the ground; their proportions vary by race. Wrap each model in a gameplay Group, compute bounds at load and normalize only if required. Props use meter-like world units. The Siegestone is centered at its origin with approximate radius 0.42. The human-readable source uses Blender Z-up and -Y forward, automatically converted on export.

The six arenas share pitch width 30 (x=-15..15), length 42 (z=-21..21); the exterior base/stands extend beyond the playable field. Goal planes z=±21, centered on x=0, opening approximately x=-3.55..3.55 and vertical y=0.80..3.22. Goal checking uses sphere swept through plane plus clearance; do not infer it from visual hitboxes. Side wall collision x≈±14.7, goal line z=±21 for rebounds outside the opening. Baselines, midfield and radius-9 siege arcs are visible. Arenas are unanimated and hazards are coding tasks. Art is not collider geometry.

## Athlete pivots
AthleteRoot → Hips → Spine → Head, UpperArm_L/R → Forearm_L/R → Hand_L/R. Hips also parents Thigh_L/R → Shin_L/R → Foot_L/R. The model is an articulated hierarchy of rigid meshes: it is not skin-weighted, no animations are embedded. Cache nodes by exact name; save quaternions/local rest positions; animate offsets via quaternion interpolation. Blend run/idle/action states and reset joint offsets after actions. In three.js, rotation X is natural forward/backward limb swing; tune sign based on +Z forward and inspect. Hips may bob. Never overwrite original scale. Use shared cached meshes/materials; for alternate uniforms clone selected materials ending in _jersey/_trim. Distinct race silhouette and crest are part of model geometry.

## UI and branding
The title artwork is a 1400×840 render made from the actual game models. The six portrait PNGs are 400×480, and six corresponding 320×320 transparent crest PNGs are ready for team selection and HUD presentation. Use the real art; place selectable UI controls over or beside it, never bake interactive labels into the art.

## Rendering and performance
GLB PBR materials contain base-color and emissive values. Convert suitable materials to MeshToonMaterial with original color and a compact nearest-filtered gradient; emissive materials remain luminous. Use only a few lights, selective silhouettes and shadow proxy circles. These are deliberately stylized low-poly base assets, not finished shaded game frames. Apply runtime character animation, cartoon outlines, effects, crowd instancing and game UI. Bake/merge decorative static meshes by material after import (static stadiums have hundreds of nodes), keep animated parts unmerged. Do not import all six arenas into the same active scene. The crowd fan model can be instanced or merged into a small reusable spectator geometry. No sound or music files are part of this kit.

## Rebuilding assets
`blender -b -t 6 -P tools/build_assets.py` regenerates geometry and previews under public/assets. `blender -b -t 6 -P tools/render_previews.py` renders preview artwork from existing GLBs. `blender -b -t 6 -P tools/render_branding.py` regenerates transparent crests and the title artwork; `tools/rebuild_arenas.py` can regenerate the six arenas independently. Generator does not require third-party Blender packages; no external source textures. Run `python tools/verify_assets.py` after regeneration to write the manifest and verify expected GLB headers/hierarchies. Keep existing product assets unless deliberately updating the art.
