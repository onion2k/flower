# Roadmap

Written in September 2026 as a plan for eight long-term directions, and
rewritten at the end of that month when all eight were in. A second phase,
realism, was planned and built in the same month, all nine items of it;
a third filled the catalogue of sketches; a fourth gave the camera its
own panel and a focus helper; a profiling pass then took the cost out of
final and traced quality. This records what each became, the
decisions worth knowing before touching them, and what is still open. The
original plans' reasoning is kept where it still explains the shape of
the code.

## What the pipeline gives us now

- **Four ways to make a mesh.** A plate from a 2D outline (`extrude`, and
  `extrudeStepped` for tiers), a sweep of a profile along a curve, a
  revolve of a silhouette, and a parametric sheet thickened into a shell
  (`mesh/surface.ts`). New shapes are mostly new outlines, curves and
  functions, not new mesh code.
- **Parts of one metal can be cast into each other.** `joins cast` in a sketch
  gives every place where two parts of one metal cross a smooth fillet, and
  the parts stay parts: engraved, enamelled, clicked on and counted as before.
- **Every mesh carries surface coordinates in millimetres** (`Mesh.engrave`)
  beside its 0..1 uv: flat coordinates on a plate's caps, arc length and
  perimeter on a sweep, angle times local radius and silhouette distance on a
  revolve, arc lengths on a sheet. Anything drawn on a surface — patterns,
  lettering — is drawn in these, so a groove is the same width on a plate, a
  wire and a bead.
- **One material model, two renderers.** The raster shader draws the piece
  procedurally except for the glyph atlas and the shadow maps; metals,
  nacre, gems, plastics, wood, lights and enamel are `model` cases in one
  `Material` record. The path tracer (traced quality) walks a CPU-built
  BVH of every placement and shares that record and every field function,
  so relief, engraving, lettering and wires are the same code lit honestly.
  Where the two disagree, the tracer is the reference, and comparing them
  at the same pixels has found two lighting bugs already.
- **The shader engraves per pixel.** A height field in surface millimetres,
  its gradient bending the normal: the chased vein relief, seven patterns,
  and lettering from a signed-distance atlas all go through the same bend.
- **Lighting**: a baked environment (four presets or a loaded HDRI), a
  reflection probe of the piece and its table, one movable area key with a
  soft shadow and a studio rig of up to three more, each with its own
  shadow, the piece's own lights sampled as spheres along every glowing
  part with six-face shadows, per-pixel contact occlusion, and a film pass
  (AgX, grain, vignette, fringe, depth of field) at the end.
- **A camera** with a lens in millimetres, a horizon tilt, a lens shift,
  viewpoint presets, sliders that follow a drag, and focus peaking to show
  what is sharp.
- **The table is geometry.** A 256² grid, flat for the hard surfaces and
  displaced by a baked height map for the cloth cushions; the tracer
  marches the same height map, and the piece's reflections meet it
  exactly.
- **Three qualities.** Draft for working (a laptop screen's worth of pixels,
  a light bake), final for looking (a larger budget, supersampled once the
  view is still), traced for the honest answer (a sample per frame in
  bands, converging while the view is still).
- **Symmetry is a list of matrices**, now including a recursive one, and any
  number in a sketch can carry play (`rnd`) that the growers draw from.

## What was built

### 1. Art deco and geometric forms

Outlines are a value kind of their own in the sketch language: `fan`,
`chevron`, `sunburst`, `ziggurat`, `keystone`, `scallop`, `lozenge`,
`polygon`, `roundel`, `stadium`, `card`. `plate(outline, thickness, cut,
bore, bevel, enamel, tiers, shrink)` extrudes one — flat, or as a ziggurat
of tiers shrunk about the centroid, built as one watertight mesh with each
tier's tread an annular cap and no hidden faces. Examples: `deco`.

Worth knowing: an odd blade count puts a trough, not a crest, on a fan's
centre line; `ziggurat`'s `steps` count includes the top slab.

### 2. Curves and surfaces

Curves: `lissajous`, `rhodonea` (the rose curve — `rose` is a gem cut and so
a bare word), `sine`, `knot`, `superellipse`; any wire, blade or `along`
takes them. Surfaces: `saddle`, `ripple`, `helicoid`, `mobius`, `seashell`
(`shell` is the symmetry) and `patch`, each a shell with face and back
anchors, taking thickness, enamel and engraving like a plate. The generator
rims open edges and leaves closed ones alone; a Möbius band closes on itself
with a flip and needs nothing more. `patch` takes its sixteen control points
as plain arguments, so no nested-list literal was needed. Examples:
`trefoil`, `solids`.

### 3. Engraved patterns

`part x = ... engraved hatch(scale, depth, angle)` with hatch, crosshatch,
guilloche, basketweave, rays, wave, stipple. Plates engrave their caps only;
the pattern fades to plain metal as its pitch nears a pixel. Under a
translucent enamel it is basse-taille. Examples: `engraved`, `deco`.

Worth knowing: on a tapering revolve the angle-times-radius coordinate
shears row to row (the "pineapple" diagonal on a stippled bead). Centring
the seam halves it; it cannot go without stretching the pattern.

### 4. Natural forms

Shells came with the surfaces. Branching is the `tree` symmetry (`branch`
is a part): `tree(depth, count, length, spread, shrink, twist, tips, phase)`
places a twig at the tip of every twig, each child in its parent's frame so
shrink compounds, and `tips: yes` one level deeper than the twigs puts buds
at their ends (author them large: they are shrunk as many times). With
`rnd()` in its measures every fork is its own. Examples: `coral` (a flat
fork of two), `bonsai` (three limbs a fork, twisted, in three dimensions).

### 5. Lettering: runes, kanji, glyphs

One mechanism for both routes the plan considered: a signed-distance atlas
rasterised on a canvas — real fonts through fillText, so kanji come through
the system's fonts, and Elder Futhark from a stroke table so runes need no
font — read through the engraving coordinates and the same normal bend as
the patterns. `engraved text("1928", size, depth, angle, at, font)` and
`engraved runes("odin", ...)`; a part may carry a pattern and lettering
together; `at` is an offset from the middle of the face. The cut's floor is
darkened and roughened so letters read as cut, not outlined. Example:
`inscribed`.

Worth knowing: a sweep's uv is left-handed, so its engraving coordinates
flip v to read the right way from outside; a line does not wrap round a
closed band's seam; the runes are approximations worth checking against a
reference for any you care about.

### 6. Neon, diodes, light tape

Thirteen light materials (`in pink neon`, `in amber diode`, …) shade as a
glass skin over their own radiance and bloom. Every placement of one is
sampled as up to six spheres of light down its length, each carrying its
share of the surface area, into a 48-light buffer; the first 32 get a
six-face depth cube each, baked when the piece or its lights change (they
never move relative to each other), with the emitter's own part left out.
Brightness: `glow n` after a part's material or on a placement, in sky
units, and a glow slider that scales them all. Example: `neon`.

Worth knowing: under the studio sky, whose irradiance is about six times
unity, a tube reads pastel — dusk shows it as neon. Metal has no diffuse
lobe, so a light shows on bare metal only as a specular streak; the example
gives its backplate a black enamel face for that reason. Lights beyond the
first 32 samples cast no shadow. The shadow softness is fixed.

### 7. Silk and velvet, as cushions

`velvet` and `silk` in the table picker are pillows: a plump rounded pad the
piece sinks into. Velvet is a near-black pile with a sheen that rises toward
grazing; silk an ivory satin with its highlight streaked along the floats.
The shape is baked (`render/cushion.ts`) from a depth render of the piece
straight down: a tight collar wherever a part touches (a steep min-plus cone
over eight directions), a broad sag from a tent-weighted blur of the
footprint counting only what comes down to the cloth, capped by the pad's
dome. So a plate presses the whole pad down, a ring sits in a shallow hollow,
a stem only dimples, and a canopy high above carries nothing.

Worth knowing: the first version tilted a flat plane's normals and read as
rigid; the second used one drape slope and dug a faceted pit under a trunk;
the third pressed the pad down under a whole canopy. Each was a real render
of a real case. The walls of a deep dip still show faint facets from low
angles.

### Play

`rnd(centre, spread)` is a number somewhere in centre ± spread. Where one
number is wanted it samples once (including `let` and arithmetic); `tree`
draws afresh per limb (length once per parent, since a twig is one mesh);
`jitter(symmetry, turn, tilt, shift, scale)` shakes any symmetry per copy.
Draws are seeded from the rnd's own numbers plus a sketch-wide `seed n`, and
each consuming parameter gets its own stream, so identical rnd()s agree —
leaves follow limbs — while a spread and a twist written alike do not move
in step. A sketch renders the same on every keystroke.

## Infrastructure as it stands

- `Material` is 272 of a 512-byte stride (grown for the gem planes), so
  there is room for the next few fields.
- Frame group bindings: 0 frame, 1 environment, 2 BRDF, 3 sampler, 4
  occlusion, 5 key shadow, 6 comparison sampler, 7 lights, 8 local shadow
  array, 9 reflection probe, 10 contact occlusion, 11 rig shadow array. The
  frame uniform is 272 bytes of scene then three rig lights at 96 each. The
  group is visible to compute too, for the tracer. Material group: 0 record,
  1 glyph buffer, 2 glyph atlas, 3 gem planes. Ground group: 0 record (80
  bytes), 1 occlusion, 2 cushion height. The tracer's own groups: 1 the
  material records as one storage array of 512-byte slots plus glyphs and
  atlas, 2 the scene (params, nodes, triangles, positions, attributes, a
  uniform group table, inverses, the ground record, two accumulations, the
  output).
- The shader text is in pieces so the tracer can share it: `FRAME_STRUCT`,
  `COMMON`, `MATERIAL_STRUCT`, `MATERIAL_FIELDS`, `GROUND_STRUCT`,
  `TABLE_SURFACES`. Anything with a derivative (`dpdx`, `fwidth`) stays in
  the fragment shaders; the surfaces take a footprint as an argument
  instead.
- Storage buffers are limited to 8 per stage on the machines this runs on,
  and the tracer uses all of them. Anything more goes in a uniform.
- Draw groups are keyed on mesh **and** surface (metal, finish, enamel, vein
  metal, engraving, inscription, glow): memoised parts share one mesh object
  across materials, and grouping by mesh alone once gave the second part the
  first's material.
- Depth-only passes bind a stand-in for any array they render into, or
  WebGPU rejects the whole frame and everything goes dark.
- The language gained: outline, engraving, inscription and random value
  kinds; `engraved` and `glow` clauses; a `seed` statement. No new literals.

## Second phase: realism

Assessed late September 2026, with the first phase complete, and built over
the days that followed. What the renderer did at the time: a procedural
analytic sky at 512², split-sum image lighting, one area key with a soft
shadow, the piece's own lights with shadow cubes, per-vertex baked sky
occlusion, faked gem interiors, an ACES-fit tonemap with a 2.2 gamma,
bloom, depth of field and 4x MSAA. It was nice; it was not real.

### Why it reads as CG

1. **Nothing reflects anything but the sky.** A gold ring never shows its
   own stone, the table never appears in its lower half, the cushion is in
   no polished surface. On close-up metal this is where realism lives.
2. **The sky is synthetic.** Analytic softboxes make clean, structureless
   reflections. Real studios have edges, windows and a room.
3. **Contact is soft.** Occlusion is per vertex, so a rivet meeting a plate
   or a stone in its seat has no crisp contact shadow, and no light bounces
   colour between parts.

### The theme

The scene is static and small, so nearly everything expensive can be baked
once per edit rather than paid per frame — the way the light shadows and the
cushion already are. WebGPU is not the limit; per-frame budget is, and the
bake sidesteps it.

### Changes, in order

| # | Change | Gain | Cost |
|---|---|---|---|
| 1 | **Local reflection probe.** Bake a cube map at the scene's centre whenever the piece changes, prefilter it with the existing environment pipeline, sample it with parallax correction blended with the sky. Metal reflects the piece and the table; its irradiance gives one bounce of colour bleed for free. | Largest single jump | Moderate, mostly reuse |
| 2 | **Load a real HDRI.** Parse a Radiance file into the existing prefilter, with rotation. Structured reflections in polished metal. | Large | Low |
| 3 | **Ray-traced gems.** The cuts are generated, so each stone's facet planes are known: intersect the ray with them in the shader for two or three bounces — true refraction, total internal reflection, dispersion — replacing the fake interior. | Large for stones | Moderate |
| 4 | **Camera and film.** AgX or a true ACES transform instead of the fit, an sRGB curve instead of 2.2, a gentle vignette, film grain, a trace of chromatic aberration at the edges. | Medium, cheap | Low |
| 5 | **Per-pixel contact occlusion.** GTAO from the depth and normal buffers over the baked per-vertex term. | Medium | Moderate |
| 6 | **Micro-detail on metal.** Fine polish swirls, smudges, dust on the cushion; procedural like the existing micro-variation. | Medium on close-ups | Low |
| 7 | **Supersampled final.** Render final quality above native resolution and downsample. | Small but visible | Trivial |
| 8 | **A studio rig.** Fill and rim lights beside the key, as presets; the key machinery exists. | Medium | Low to moderate |
| 9 | **A progressive path tracer for final quality.** A BVH built on the CPU, a compute shader accumulating samples while the view is still, the raster path kept for editing. Interreflection, soft shadows, refraction and bounce become exact. | The real answer | High, but bounded |

### What each became

- **2, HDRI (September 2026):** `render/hdr.ts` parses Radiance files
  (run-length and flat); `bakeEnvironment` takes an `image` and draws the
  cube from it with an equirect lookup (+Z up, horizon in the middle) before
  the same mip chain, GGX prefilter and readback. The image is uploaded as
  half floats so it filters; a loaded probe is scaled by its mean radiance
  to the studio preset's (1.08), so exposure means the same under both. A
  "load HDRI…" button in the light panel adds `image` to the environment
  picker. The key light stays a separate light: a probe has no sun of its
  own.
- **4, film (September 2026):** the composite pass gained AgX (Sobotka's
  base look, inset/outset matrices, the sigmoid fit) beside the ACES fit, a
  real sRGB curve instead of a 2.2 power, a vignette, pixel-fixed grain that
  weakens in the highlights, and lateral fringe. A Film panel: tonemap,
  vignette, grain, fringe. The page colour behind the piece is inverted
  through whichever tonemap is active (AgX by iteration, since it mixes
  channels), so it still comes out as itself. AgX renders bright gold as a
  paler champagne — its rolloff — where ACES keeps it saturated; both are a
  click apart.

- **1, reflection probe (September 2026):** the lit scene is drawn from
  just above the piece into six 256² faces whenever anything that shows in a
  reflection changes (piece, materials, lights, key, sky, table, occlusion),
  filtered by roughness with the sky's own pipeline (`filterCube`), and read
  everywhere the sky was read (`reflectionAt`, `irradianceAt`) with parallax
  against a sphere of the scene's size, blending back to the sky where the
  probe saw nothing. Alpha is made a hit mask on the way in: the scene writes
  distances there for the depth of field. Two lessons: the probe must stand
  in clear air — the scene's centroid is often inside a stone, and a probe
  drawn from inside a gem fills every reflection with the inside of a gem;
  and single-sample variants of the scene pipelines were needed, since the
  main ones are multisampled. Gold on oak now takes the oak; a ring's
  underside takes the velvet. One bounce: the probe does not see itself.
- **3, traced gems (September 2026):** every facet of a cut is recorded as a
  plane by the generator (`Part.gemPlanes`, ~130 for a brilliant since each
  antiprism triangle is its own), packed into a storage buffer at material
  binding 3, and `gemTraced` runs three channels through the convex stone:
  Fresnel at entry, up to five internal bounces with total internal
  reflection and Beer's-law absorption judged over the stone's width, and
  each escape looked up in the probe and sky. The material record grew to a
  512-byte stride for the plane range and size. Cabochons keep the folded
  approximation. A brilliant now shows real facet structure and fire, with
  its table's oak seen through the pavilion.

- **5, contact occlusion (September 2026):** `render/ao.ts`. Each frame the
  piece and the table are drawn depth-only at render resolution (the scene's
  own depth is multisampled and discarded), a half-resolution pass samples
  four directions by six steps within 2.5 mm with a per-pixel turn, and a
  depth-aware 5×5 blur settles it. The shaders read it by pixel through
  frame binding 10 and fold it into the per-vertex occlusion, so it shades
  the sky's light and the specular occlusion the way the bake does; the key
  and the piece's own lights are shadowed separately and untouched. A
  `contact` slider in the light panel; 0 skips the passes. On bare metal it
  is subtle by nature — metal has no diffuse — and shows most on cloth and
  wood under the piece and inside a ring.
- **6, micro-detail (September 2026):** behind a `detail` slider in the film
  panel. Polished metal (roughness under 0.35) carries two families of fine
  buffing swirls, turned by a slow noise so they wander, that haze the
  highlight and bend the normal a hair along their grain, and slow blotches
  of handling oil that lift the roughness. The cloths carry a sparse scatter
  of pale dust flecks. All drawn from the part's own coordinates, so they
  stay put as it turns.

- **7, supersampled final (September 2026):** `PostChain.resize` takes a
  factor; in final quality the scene, its depth, bloom, depth of field and
  contact occlusion are all drawn at twice the canvas each way, and one box
  pass averages each block down before the film. The film — grain, vignette,
  fringe — stays per canvas pixel. The multisampler only ever settled edges;
  this samples the shading too, so engraving, wire and sparkle stop
  shimmering. Dropped where the frame would pass twice the pixel budget.

- **8, studio rig (September 2026):** the frame uniform carries up to three
  more disc lights (`RigLight`: direction, strength, colour, size, and its
  own view of the scene), each with a layer of a 1024² shadow array at
  binding 11, baked with the key's. The key's disc-light functions were
  made generic (`discSpecular`, `discDiffuse`, `discShadow` over either
  map) and `rigAt` sums the rig for the piece and the table. Presets in the
  panel set the rig round the key — fill, rim, three point, clamshell — and
  follow it when it moves. None is baked into the sky, so they need no
  rebake.

- **9, path tracer (September 2026):** `render/bvh.ts` flattens every
  placement into world-space triangles under a binned-SAH hierarchy;
  `render/tracer.ts` walks it in a compute shader, one sample per pixel per
  frame while the view is still, accumulating into a float texture and
  writing the mean into the post chain's scene target so bloom and the film
  follow. It shares the raster shader's material record and field functions
  (`MATERIAL_STRUCT`, `MATERIAL_FIELDS`, `TABLE_SURFACES` are now separate
  strings; the record is copied into a private `material` at each hit), so
  relief, engraving, lettering, wires, planishing, patina and wear are the
  same code. Materials: metal (GGX with VNDF sampling), enamel as a glass
  coat over its colour, nacre, plastic and wood, lights as emitters, stones
  as refractive dielectrics traced through their own mesh with absorption
  and per-path dispersion. The key, the rig and the piece's lights are
  sampled by next event; escaped rays read the prefiltered sky at the
  lobe's centre, as the raster does, which is a little blur for a picture
  that settles in a few dozen samples. A third quality, `traced`, in the
  panel; the raster path draws while the view moves. The table is a plane
  (a cushion's dome is not traced), and there are at most 256 groups.
  Finding: comparing the two paths exposed a probe bug — the env filter's
  mip downsample wrote alpha 1, so every probe read softer than a mirror
  reported a hit and dropped the sky. Fixed; the raster path is brighter
  from the environment than it had been since the probe landed.

### How it went

The plan said items 1–8 would each patch one symptom of not tracing rays,
stack, and plateau below what 9 gives, and that was so. The suggested order
(2 and 4, then 1 and 3, then 5 and 6, 7, 8, 9) was the order built. Two
things the plan did not foresee:

- The tracer was worth building for the comparison alone. Its first
  pixel-by-pixel check against the raster path found the probe had been
  dropping the sky since it landed (the filter's mip downsample wrote alpha
  1), which none of the intervening captures had made obvious because the
  key carried the scene. With the sky back, the presets lit the piece like
  an overcast day — their irradiance is about three times the key's at its
  default — so the ambient default came down from 1 to 0.3, which keeps the
  key dominant and the table dark in all four presets; exposure stays at 1.
  The same comparison then found a second, older one: the environment's
  levels are GGX prefilters by roughness, not plain mips, and the footprint
  term chose the level whose *texel* matched the pixel, which on a small
  polished ring was a roughness-0.3 blur. Polished gold had read as satin
  from any distance for as long as that term existed. The footprint now
  maps to the roughness whose lobe is the pixel's cone (`sqrt(footprint)`),
  and the specular anti-aliasing measures the normal's variance against the
  mesh normal, so bumps count in full and curvature only a little. Comparing
  the two paths at the same pixels is the quickest way to catch this class
  of thing; keep doing it whenever the raster shading changes.
- Sharing the material code between the two paths, rather than writing a
  second material model for the tracer, cost one afternoon of splitting the
  shader text and repaid it at once: relief, engraving, lettering and wires
  came through the tracer unchanged. Keep it that way — a material feature
  added to `MATERIAL_FIELDS` reaches both; one added inside `fsMain` reaches
  only the raster.

Also from this phase, though not on the list: the cloisonné wire is now a
half-round bead of its own metal that flattens into roughness as it nears a
pixel wide, after the archvis lighting had left it a flat pale line.

### Open, from the second phase

- Caustics — a polished ring throwing light on the table — arrive as
  speckle and take hundreds of samples to smooth.
- The raster and traced paths still differ in places: the enamel's body
  reads brighter in the raster, the probe's one bounce is not the tracer's
  six, and the probe at 256² cannot show a band's inside reflected in its
  outside as the tracer does. Where they disagree, the tracer is the
  reference.
- Traced quality re-samples from nothing on any change to the frame, the
  exposure slider included, though the exposure is applied at the write.
- The tracer takes at most 256 draw groups, and the storage-buffer limit
  leaves no binding to spare.

## Third phase: the catalogue of sketches

Asked for at the end of September 2026, once the renderer was where it
needed to be: more examples, especially flowers, jewellery and art deco.
Twenty-nine were added, every one from parts the catalogue already had,
and the picker now groups them as Jewellery (23), Art deco (9), Flowers
(26), Foliage & seed, Weapons, Structures and Techniques.

- **Flowers:** lily, peony, lotus, snowdrop, sunflower, magnolia, dahlia,
  hydrangea, bluebell, crocus, calla, cherry.
- **Jewellery:** bangle, tiara, girandole, signet, eternity, halo, hoops,
  rivière, locket, cufflinks.
- **Art deco:** skyscraper clip, cocktail ring, mantel clock, powder
  compact, table lamp, scent bottle, cuff, vanity mirror.

`src/dsl/__tests__/examples.test.ts` compiles every example and checks the
groups, so a sketch cannot rot in the picker. Every new piece was drawn on
a contact sheet in the hidden pane and adjusted before it went in, and the
language did not need to change for any of them. What the round taught,
recorded here because the next round will want it:

- **Orientation words.** `pitch 90deg` maps +Z to +X and +X to −Z, so a
  fan plate pitched a quarter opens downward with its face forward, and a
  pendant drawn along +X from its ring hangs. `roll 90deg turn 90deg`
  stands a flat plate up with its outline's +Y as up and its face toward
  +X, where the default camera is; the composition is fixed (roll, then
  turn) whatever order the words are written in. A shank's crown is at the
  band's outer radius on +X, so a ring's head is built flat as a unit and
  pitched onto it.
- **What `along()` does.** Its path runs down a placed unit's local Y, with
  local X pointing sideways off the path; settings on a flat arc stay
  upright, and a chain is a two-link unit with the second link stepped
  along Y and pitched a quarter, repeated at half the count.
- **Flowers.** A bell is built mouth up, so turned over inside its unit it
  hangs from a raceme; a wire whose path already rises needs no tilt on a
  ring; a lily's recurve wanted width 17, cup 30 and curl −80 on a −36
  tilt; a sunflower's head is a unit pitched onto a stalk that bends
  through a right angle.
- **Gotchas.** A part name shadows a word (`part quill = petal(shape:
  quill)` fails); a mirror reflects the dark studio and reads as black
  glass; a step-cut aquamarine seen from the side does too, and moonstone
  reads as frosted glass instead.

## Fourth: the camera

Asked for after the catalogue: rig options for the camera, and a way to
see the focus.

A **Camera** panel — viewpoint presets, a
lens in millimetres on a 24 mm frame (42 is the old 32° view), elevation,
azimuth and distance sliders that follow a drag on the canvas, a horizon
tilt, a lens shift (rise and cross, as an architectural lens has, carried
in the projection's z column so verticals stay vertical), and the depth of
field and focus that were under View. The tracer's ray generation and the
contact occlusion's depth reconstruction both take the shift; roll comes
through the view matrix, so everything downstream has it for free. Camera
rays that miss now return the page colour in the tracer too, so the two
paths frame and backdrop alike. A **focus helper** (a toggle in the same
panel) is focus peaking: the composite tints green whatever the blur would
leave sharp — the piece and the table carry their distance in alpha — and
one green line marks where the plane of focus meets the table. Two earlier
tries taught what a helper has to be: a gridded card square to the line of
sight is a flat overlay from the camera and shows nothing of depth, and a
gate of contour lines standing in the scene is accurate but abstract. The
tint is on the picture itself, which is what "what is in focus" means. The
line shader now writes distance in alpha, so the depth of field treats
anchors and helper lines as things at a distance rather than smearing them.

Also in this round: the display example's ring stood stone uppermost (a
shank's crown is on +X, and pitching it +90° had sent that to −Z).

## Performance, measured

Profiled at the end of September 2026 in the in-app browser at 1400×1000.
Draft is in good shape — a frame is 5 to 14 ms from the solitaire to the
840k-triangle boutique, a keystroke rebuild 8 to 20 ms with parts memoised,
a cold compile 20 to 115 ms — so the cost was in final and traced quality
and in what followed every light change. Three things were done:

- **Final supersamples only when the view is still.** Orbiting in final
  used to draw four times the pixels of every interactive frame; now the
  scene is drawn at the canvas's size while the camera moves and at twice
  it once it settles, the way the tracer already hands off.
- **The tracer works in bands.** A sample is traced in bands of rows sized
  to about 1.5 Mpx a dispatch, each band copied back into the accumulation
  as it lands, so no frame waits on more tracing than a frame's worth and
  the panel stays responsive at the full pixel budget. Measured: five
  dispatches of 4 ms replacing one of 15 ms, with no seam.
- **The probe waits for a slider to stop.** A rebake is six views of the
  whole scene (20 to 30 ms); it now runs 150 ms after the last change,
  as the daylight sun already did, and ten ticks of a slider bake once.

- **Draft tessellates lighter.** One detail setting (`mesh/detail.ts`)
  scales every segment count and chord tolerance; draft sets it to a half.
  A count is brought down whether the generator chose it or the sketch
  wrote it — `segments: 72` asks for smoothness, not for seventy-two of
  anything — but never below eight and never above what was written, so a
  hand-set hexagon is a hexagon at any quality. A plate's cap refines by a
  chord limit that doubles, its flat-cap grid halves, and its bevel bands
  take two steps for three. The generators do the scaling, not the
  language, so the catalogue's parts come down too; the evaluator keys its
  part memo on the detail, and a change of quality rebuilds the piece. The
  hydrangea goes from 1,016,000 triangles to 337,000, the boutique from
  843,000 to 310,000, the bouquet from 1,968,000 to 730,000, and the
  frame and the occlusion bake fall with them.

- **The full occlusion bake waits for the edits to stop.** At final
  quality a change to the piece used to restart a bake of 256 directions
  at 2048² on every keystroke, half a second to a second and a half that
  never finished while typing. Now every change bakes at draft density at
  once, so shadows are on screen within a frame, and the full bake goes
  350 ms after the last change; a further change moves the due time on.
  The same due-time pattern as the probe and the daylight sun.

Still open: contact occlusion could be a final-only feature.

## As a library

Asked at the end of September 2026: how much of the renderer could power
other applications, and which. The import graph says the renderer is
already nearly a package. `render/` and `gpu/` are about 8,300 lines and
import nothing from the language, the part generators or the editor; they
need only the mesh record (positions, normals, uvs, indices, and the
optional enamel, cap, uvSpan and engrave arrays), the anchor, relief,
engraving and inscription types, Vec3 and Box3 with the matrix helpers,
and two mesh functions (engraving coordinates for a mesh without them, and
edge-wear analysis) — some 600 lines that would move with it. Going the
other way, the language and editor take only the materials catalogue from
the renderer, for the names of metals, finishes and enamels. The part
generators, mesh builders, geometry, symmetries and assembly are another
8,000 lines that import nothing from either, and are a second package on
their own: the catalogue.

What the renderer is, judged against any new use: a still-life renderer.
One small object on a table at millimetre scale under a fixed
environment, its quality coming from bakes that rerun when the scene
changes and from time spent while the view is still. Every material is
procedural; there is no texture support. One camera model, an orbit, no
scene graph, animation, culling or level of detail.

The applications considered, and the fit:

- **Math-based sculptures.** The best fit, nearly a subset of what exists:
  parametric surfaces, wire on any curve, the mathematical paths, the
  metals, the turntable. Needs a scale parameter (done: `mmPerUnit`) and
  headroom for denser meshes (done: eleven million triangles measured).
  Small.
- **Archvis interiors.** The same intent as the realism phase at another
  scale; static scenes and still views, so the bake-then-look design holds.
  Needs metres, rooms as geometry in place of the table, several shadowed
  lights of more kinds, more than one probe, textured materials, glass.
  Medium, and it pulls the renderer toward general.
- **A puzzle box.** Right scale, part count and look, and picking exists,
  but parts move, and every move restarts the occlusion bake and the probe.
  Workable at a modest rate for a small box; done well it wants dynamic
  occlusion for the moving parts, animation and an input loop. Medium,
  with the engine parts new.
- **A platformer, a clockwork FPS.** A different engine: moving worlds,
  skinned characters, dynamic lights with cascaded shadows, culling,
  streaming, physics, audio, a free camera. What carries is the material
  code — for a clockwork world the brass, steel, patina, engraving and
  polish are an asset — and the film pass, as a shader library inside
  another engine. Large, and the renderer would not be the core.
- **A business data visualiser.** Wants text, lines, axes, transparency,
  thousands of instances, an orthographic camera, hover; has no use for
  the materials. A different product.

What this changes about the extraction. For the first three, the library
should be designed rather than lifted: a scale parameter through everything
that assumes millimetres; a scene interface with add, remove and move, and
the bakes as stages that can be skipped or made dynamic; texture support
beside the procedural surfaces; lights as a list of several kinds each
with its own shadow; the headless renderer split from the orbit and the
DOM, with an orthographic option and a free camera. For the games, the
smaller plan is the right one: extract the material shaders and the film
pass, and build or adopt a real-time engine around them. Either way the
first job is the same — split the 2,000-line viewer into a headless
renderer and the glue on top — and is a day or two.

That split is done. `render/renderer.ts` is the renderer: it takes a
device and a format (`Gpu`, which `createDevice` gives without a canvas),
owns every GPU resource, the camera, the bakes and the frame, and draws
into whatever texture view `render` is handed, only asking for it once a
frame is due. It has no canvas, pointer, resize observer, timer or loop.
What it cannot know it is told each tick: the target's size, whether the
view is moving, and the focus and subject distances in world units.
`render/viewer.ts` is the glue, under 300 lines: the canvas and its
context, the orbit, the resize observer, the frame loop, the adaptive
resolution, the pixel budgets, and picking from page coordinates. It
forwards the panel's surface unchanged, so `main.ts` did not move. The
one behaviour that changed shape is the daylight sun's re-bake, which was
a `setTimeout` and is now a due time the renderer checks on its next
frame, the way the probe already waited. The bakes and the post chain
were only ever using the device and the format, so they now take `Gpu`
and compile without a canvas in sight.

The seam has a test on it, run headless in Chrome since node has no WebGPU
(`npm run test:gpu`): a device with no canvas, a sketch from the catalogue
grouped for drawing (`assembly/groups.ts`, moved out of the page for it), a
frame into a texture, the pixels read back and the piece found at the
centre. Its first run caught the one thing the split had left loose: an
environment disposed while its sky was still being read back, face by
face, submitted copies from a destroyed texture.

The scale parameter followed, as `mmPerUnit` on the renderer's options: how
many millimetres one world unit is, 1 for the catalogue. Nothing about the
world changes — meshes, matrices, camera, lights and anchors are in whatever
unit the caller has — but a survey found what the renderer fixes in real
sizes, and each now goes through the one number: the polish swirls, hammer
marks, patina and grain drawn from a part's own coordinates; a cloisonné
wire's width and its bead; the floor under a stone's absorption; the
table's grain and its cushion's height, spread and pressing; the reach of
the contact shadow; the spacing of a glowing part's light samples; the
wear analysis's notion of a tight radius; the near planes of the probe and
the local shadows; and the step a traced ray takes off a surface. The frame
uniform carries the unit so the shaders convert where they need
millimetres, and the viewer's orbit opens its range to whatever is framed.
The test draws the rosette a second time modelled in metres and told so,
and holds the frame against the millimetre one: they differ by a tenth of
a level in 255. Told nothing, the first frame differs by nearly four, most
of the fixed sizes being under a pixel at that frame's size. What is not
covered is the catalogue: its generators and chord tolerances are in
millimetres and stay there, since a sculpture app brings its own.

Then the headroom, measured before it was raised: a headless test builds
a parametric shell at rising density and times every stage. At three
million triangles everything held; at eleven million, three things gave.
The occlusion bake dispatched one workgroup of 64 vertices along one
axis, past the 65,535 a dimension allows: it takes rows now. The traced
scene's buffers passed the default 256 MB a buffer and 128 MB a storage
binding, which the adapter lifts to four gigabytes when asked: the device
is now made with the adapter's own limits. And the CPU: the wear analysis
took four seconds, most of it building strings to find the vertices that
share a position, and ran twice, once for the raster upload and again in
the tracer's scene; it keys a hash table on the quantised coordinates now,
five times faster, and the tracer takes the wear the renderer has. What
was left, five seconds of building the hierarchy over eleven million
triangles, went to a worker: the raster view stays live and the tracer
starts when the scene lands, with a token so a scene for a piece since
replaced is dropped. Eleven million triangles now upload in a second,
draw a draft frame in a twentieth, bake their shadows in under one, and
trace within a quarter of a minute of asking; three million are ready to
trace in a second and a half. The next lever, if it is ever needed, is
the hierarchy's leaf size: four triangles a leaf gives seven million
nodes, and eight would halve the build for a little more work a ray.

## Lettering round the seam

The oldest open item from the first phase: on a band, a line of type at
the seam was cut off, and the seam quad itself was a stripe. Both came
from the same place. A closed sweep stitched its last ring back onto its
first, so across that one quad the surface coordinate ran from the path's
length back to nought — a whole loop of pattern squeezed into it, no
lettering able to cross, and, since uv ran from 1 back to 1 as well, no
tangent frame for the shading. The closed sweep now carries its first
ring twice: the same positions and normals, at the far end of the way
round, with the coordinate and u carrying on past the join, and the mesh
records the loop's length as its engraving period. The material carries
that period to the shader, which takes the way round nearest the line's
centre before it looks up the glyphs, so a line straddling the seam is
whole on both sides. The wear analysis saw the split ring too: each copy
held only its own side's edges, and the seam ring read a third as worn as
its neighbours. Copies that share a position and a normal now pool their
edges before the curvature is averaged, which also evened out the
profile's own seam column, and, as it turned out, a slow drift of wear
round the ring that had been there all along. Checked headless: a band
with AMOR VINCIT OMNIA centred on the seam, in the lit view, the normals
and the wear.

## The cushion, traced

The tracer's table was a plane, so a piece on velvet or silk sat on a
flat cloth in the traced view and in a dome in the raster one. The
tracer now reads the same baked height map the ground pass draws: a ray
that reaches the table's slab is marched through it in forty-eight steps
and the crossing bisected, and the hit takes the cushion's slope for its
normal, the cloth's own normal laid over it, the fold where the piece
has pressed the cloth down, and the dark matte table beyond the rim, as
the raster shades them. A grazing ray may step over a collar narrower
than its stride, which is the price of not tracing the bake's mesh. The
height field's functions are one chunk now, included by both shaders.
Checked headless: the rosette on velvet, raster against traced, the same
dome under it in both. The cushion's clearance was a fixed quarter
millimetre and goes through the unit now too.

## The scene as an interface

What the puzzle box asked for: parts that move without every bake
starting over. The bakes were sorted by what they depend on. The key's
shadow, the rig's and the piece's own lights are redrawn whenever
anything moves, and cost a pass; the cushion and the probe are cheap
bakes with a debounce; the traced scene rebuilds off the thread. Only the
sky occlusion is dear, and it is the one bake a moving part must not
restart. So a group may be marked dynamic: it is left out of that bake,
casting nothing into it and receiving nothing from it, which the lookup
already reads as unoccluded, while the key's shadow, the contact shadow
and the cushion still follow it. `move` writes a group's matrices in
place and redoes what follows them, and bakes the occlusion again only
for a static group. `setInstanced` itself learned two things on the
way: a mesh already on the GPU keeps its buffers, so a scene that
changes in one part uploads one part — every keystroke in the editor
had been uploading the whole piece, and a wire along a spiral was a new
mesh every compile until curves learned to carry the key of the call
that made them, and a solder fillet likewise until its cache outlived
the compile — and a scene whose static groups
are as they were keeps its bake, so a dynamic part may be moved or
exchanged through the same call. Not done: a real scene graph, or a
parent that carries its children; a caller composes matrices itself.
The test lifts the rosette's heart as a dynamic part under a standing
bake, then moves a petal and sees the bake begin again.

## The sky, sampled where its light is

The tracer read the sky prefiltered at a bounce's roughness, and blurred
further after any matte bounce: the defence against a matte surface
finding a small bright light by chance and covering the table in
fireflies. The sky now has a distribution — radiance times solid angle
over the sample cube the occlusion bake already reads back, cumulative,
on the CPU, uploaded as a small texture — and at every surface but a
mirror the tracer draws one direction from it, tests it for occlusion,
and weighs it against the surface's own sampler; a path that escapes by
the surface's choosing is weighed the other way, so the two halves make
one estimate. With that in place the sky is read sharp wherever a path
goes, and the blur stands only until the distribution lands.

Getting the measurement right took two tries, and the record should say
so. The first reference was traced sharp but read the sky at the lobe's
centre — the normal, for a matte bounce — which is what the blur had
always done and is right only for a blur. Against a uniform sky no
harm; under an overhead light every matte escape read the bright band,
and a furnace (below) caught it: a table under a band of sky came out
double. The read is along the ray now, and the reference was traced
again. Against that reference, error in levels at 24, 96 and 300
samples: the studio 2.3, 1.2 and 0.7 where the blur gave 2.1, 1.9 and
1.7 and stops there; daylight 1.1, 0.7 and 0.5 where the blur gave 1.0,
0.7 and 0.6; dusk 1.1, 0.8 and 0.6 where the blur gave 1.2, 1.0 and
0.8. So the blur is the smoother start, wrong in the limit by a level
and three quarters in the studio; the sampled sky is right in the limit
and ahead from a few dozen samples on. The daylight sky turned out the
least concentrated of the four, since the key light carries the sun and
the sky's own disc is a few texels; the studio's softboxes are what the
sampling finds.

## The furnace

A test that holds both paths to a known answer. A Lambertian table
under a sky gives off its albedo times the sky's cosine-weighted
irradiance over pi; the sample cube lets that integral be taken on the
CPU, and a uniform sky of the same value gives the pixel it maps to
through the film. Under a uniform sky the raster and the tracer agree on
the table to a level. Under a band of light overhead both land by the
integral — the raster four percent under, the tracer five over. This is
what caught the tracer's doubled sky, and it is in the GPU suite now.

## The probe's second bounce, and what the measurement found instead

The probe is drawn twice now, the second pass reading the first, so a
band's inside shows in its outside. It works — a ring's band changes by
up to ninety levels in places — and it is cheap. But held against the
tracer on four scenes it moves the error by nothing: the raster is eight
levels from the tracer on a lit pixel in the studio, with or without it.
The furnace says where the rest is. On the table, nothing. On a satin
silver bead under a uniform sky, the raster reads the sky's own colour
down most of the bead, the tracer reads the dark table over its lower
half, and the tracer is right: from the camera's height a sphere
reflects the table over that much of itself. The raster's reflection of
the table comes from the probe, one cube from one point over the piece,
corrected for parallax against a sphere, and that correction puts the
table's edge far too low on the bead, with the probe's faceting for an
edge. So the gap that matters is not a bounce; it is the table's
reflection, and the table is a plane, or a height field, with a
procedural surface — a reflection ray from any point can meet it exactly
in the fragment shader and shade it with the ground's own code, leaving
the probe to hold the piece alone. That is the next raster item.
Beside it, from the furnace: a satin metal's brightness in the raster is
some way above the tracer's under an even sky as well, once the table
is accounted for, and wants the same held-to-the-answer treatment.

## The table, met exactly

The table's shading is one function now, the ground pass and the piece's
shader both calling it, and the piece's reflection reads go through a
wrapper that runs the reflection ray to the table — a plane, with one
step more onto a cushion's lift — and shades the table where it lands,
sharp for a polished face and given back to the probe's blurred read as
the face roughens past a third. The frame's bind group carries the
table's record, its baked shadow and its cushion for that. The furnace
bead is the proof: down its centre line the raster now reads the sky
then the dark table at the same rows the tracer does, where before the
table began five rows lower. On the four scenes held against the tracer
the error on a lit pixel came down a little everywhere — the ring in
the studio from 8.1 to 7.6 levels, the rosette 8.2 to 8.0, the armillary
5.7 to 5.7, the ring in daylight 4.4 to 4.1 — which says the table's
edge was a real gap and not the largest. What is left is in the metal
itself under the softboxes and in the piece reflected in the piece,
which the probe still holds from one point. Noted on the way: the probe
is drawn with the frame's exposure and read back through a shader that
applies it again, so at any exposure but one the piece's reflections of
itself and of the table are exposed twice; the table met directly does
the same, for consistency, until both are put right together.

## Exposed once, and the metal measured

The probe was drawn with the frame's exposure and read back through a
shader that applied it again, and the table met directly did the same;
at twice the exposure the furnace bead's reflected table read 193 where
the tracer read 170, at half 60 against 100. The probe is drawn at an
exposure of one now and the table's function takes the exposure to
apply, the frame's for the eye and one for a reflection, and the
reflected table reads 160 and 90 against the same 170 and 100 — the ten
levels it is off by at exposure one, and no more. That is in the furnace.

Then the metal, held to the tracer under a uniform sky and a band of
light overhead, per finish, with the finish carried on the part (a
sketch's material line sets the panel, not the part, which had every
furnace bead gold polished until it was noticed). Under a uniform sky
every finish reads the sky exactly in both paths: there is no metal gap.
Under the band a mirror agrees down the whole bead. Satin and brushed
differ on the bead's lower side, and the pictures say why: the tracer's
reflection of the table is blurred by the lobe across the table's own
shadow gradient, bright table further out bleeding into rows where the
exact hit lands on dark, shadowed table. Two things were tried and
measured and came out again — the prefiltered read taken at the lobe's
dominant direction, and a soft horizon as wide as the lobe on the exact
table — since neither moved those rows. What would is a filtered table
reflection, the table shaded over the lobe's footprint rather than at
a point, which is the next item if the satin gap is worth it; the mirror
case, the common one for jewellery, is closed.

## Shadows as soft as their light is large

The key's shadow and the rig's already took their penumbra from the
light's size; the piece's own lights — the diodes and neons — did not: a
five-tap cross over the cube map, the same edge whatever the sphere's
size or the blocker's distance. The cube lookup does what the disc
lookup does now: a search over the map for what lies between the point
and the light, the mean of its distances, and a filter widened by the
sphere's radius over the gap, so a fin standing high under a diode
throws a broad faint shadow on the plate below and one nearly touching
the plate a tight dark one. The tracer, the reference, sampled these
lights as points and so had hard shadows of its own; it samples a point
on the sphere now. On the fin scene, held to the tracer, the error on a
lit pixel fell from 28.6 to 19.6 levels with the fin high and 28.3 to
19.1 with it low, and a test measures the two edges' widths. Found on the
way: the cubes' near and far planes were told to the shader in
millimetres while the bake converted them through the unit, fixed; and
an ivory enamel under a diode reads some sixty percent brighter in the
raster than in the tracer where a sandblasted silver plate agrees within
a few percent, so the enamel's response to a local light is the next
thing to hold to the answer. Also seen: the tracer draws the diode's own
mirror image on the glossy enamel and the raster does not.

## A chess set

Asked for at the end: a precious-metals chess set, one example a man,
plus a board and the whole thing set up for a first move. Six pieces,
each shown as a facing pair — the same shapes in silver with cobalt
enamel and sapphires, and in gold with ruby enamel and rubies — on a
stepped foot with an enamel roundel let into it. The board is sixty-four
enamel squares on a gold ground with a millimetre of gold showing
between them, a guilloche border, a dentil band and a sunburst with an
onyx at each corner. `chess` brings the board in with `use` and stands
both armies on it.

Three things the set taught. A polished metal in a dark studio is a
mirror of the dark: the first pieces came out black, and what saved
them was fluting cut with `engraved hatch` — the flutes catch the key
where a plain turned column has nothing to catch it with — over a satin
body with polished collars. The flutes' angle differs by surface: a
stem measures its millimetres up the shaft, a revolve round it, so the
same fluting is angle 0 on one and 90 degrees on the other. And a
`through` of two points is a spline whose parameter is not arc length,
so eight squares walked along one came out unevenly spaced, in a
visibly crooked board; a `bow` with no sag is a straight line evenly
walked. The grid itself is made by doubling — a pair of squares to a
file, two files to four, four to eight — since the language has no grid
symmetry and `along` rotates its copies.

The men cannot be brought in with `use` the way the board is: an
imported sketch arrives whole and in the metal it was written in, and a
part carries one material, so the two armies are declared twice in
`chess`. A test checks the board's colours the way a player would — a1
dark, no two neighbours alike — and that thirty-two men stand on the
squares a game starts from, queens on the d file, white's on her own
colour.

## A ray that was never a direction, September 2026

A chess set drawn by a game built on the renderer as a library came out
black on every table but matte — the piece, the table and the light all
gone, on oak, walnut, slate, linen, velvet and silk alike. Matte was the
only one that worked, and it is the only surface that does not read the
point it is asked about.

That is the whole of it. `seen` runs a ray from a polished face down to
the table and shades the table where it lands, so a mirror shows the
table where it really is rather than where the probe's sphere put it.
Its first test asked whether the ray points upward — `dir.z >= -1e-4` —
and a NaN compares false against everything, so a ray that was not a
direction at all passed the test rather than failing it. Everything
after intersected it and asked the table what it looked like at a point
that was not a point. Matte ignores the point and answered anyway;
every other surface reads it and answered NaN. That went into the light
probe; the probe is prefiltered down a mip chain, and the chain is what
every reflective surface in the frame reads. One bad ray, and nothing
on the screen.

The fix is the test written the other way round, `!(dir.z < -1e-4)`, so
a NaN fails it and the ray is dropped for the probe's own read. It is
one line and it changes nothing that was finite before. Writing the same
guard into the three tests that follow it — the distance, the disc's
bounds — does change the picture: those NaN rays used to land inside
the disc and take matte's colour, and rejecting them moved a shadow
enough to fail `shadows.gpu`. So only the first test is guarded, which
is where the ray should have been turned away.

Two things this leaves open. Where the NaN direction comes from is not
known — a shading normal out of a degenerate frame is the likely source,
and it is common enough that guarding the later tests is visible in a
shadow. And it has not been cornered into a small scene:
`tables.gpu.test.ts` draws the chess set on all seven tables and checks
none comes out blank, but it does not reproduce the failure, which
needed the game's own scene. The note in that file says so.

## A pool of instances, and one change for many groups, September 2026

Both of these came from a chess game built on the renderer as a library,
and both are worth having for anything whose subject is a pool of parts
rather than one still piece.

`InstanceGroup` takes a `count`: how many of its placements to draw, from
the first. A group's instance count is fixed once its buffers are made, so
a program whose subject changes — a chess set that can hold nine queens
and stands one — allocates for the worst case and hides the rest. It was
hiding them at zero scale, which draws them all the same: no pixels, but
every vertex, every frame, in every pass. With a count the game submits
186k triangles a frame where it submitted 1.31M. Every pass honours it —
the scene, the prepass, the key's shadow, the rig's, the cushion, the
probe, the contact depth — as do `pick`, the scene's bounds and the scene
handed to the tracer, so nothing beyond the live end is drawn, hit,
measured or traced.

`moveAll` writes several groups' matrices and then does what follows a
placement once: the bounds, the lights, the probe, the shadows, the traced
scene, and the occlusion bake only if a static group moved. A thing made
of a dozen meshes that moves together — a man lifted off a board — cost a
dozen re-measurements of the whole scene for one movement of the pointer,
15 ms a pointermove; it costs 1.3 ms now. `move` is `moveAll` of one, and
takes a count beside the matrices.

`renderer.gpu.test.ts` covers both: a group drawn at half its pool and at
none of it changes the picture and narrows what `pick` will return, a
count past either end clamps, and two static groups moved in one call bake
once where two calls baked twice.

## Measured, not assumed: the GPU calibrated, September 2026

Every budget in the renderer was a constant chosen on one desktop — the
pixel budgets, the shadow and probe sizes, the supersample — and the one
adaptive thing, the frame pacer in `viewer.ts`, moved only the internal
scale, only while the camera moved, and forgot what it had learned on
reload. On a Windows laptop with an integrated GPU both artshape and the
chess game opened at full size, drew their first frames at a tenth of the
speed, and learned nothing from it until the next orbit. Nothing looked at
the adapter at all.

Three things now, the first slice of a governor:

- **The adapter is named.** `createDevice` reads `adapter.info` — vendor,
  architecture, whether it is a software fallback — into `Gpu.adapter`,
  with a key to keep a verdict against.
- **The first scene is timed.** `Viewer.calibrate()` draws a warm frame
  and three more at full scale, each fenced with a four-byte readback
  rather than timed round the submit, and takes the median as a cost per
  megapixel (`render/calibrate.ts`). From that comes the internal scale to
  open at — the size that brings a frame inside the pacer's own budget of
  a tick and a half — and a word, `fast` above 40 ms/Mpx and `balanced`
  below, for a page to offer as its default. A frame under 0.2 Mpx is not
  measured: a frame has a cost before its first pixel, and a pane not yet
  laid out would put that down to its pixels — which is exactly what
  happened in the hidden in-app browser, at 2×2, before the guard:
  700,000 ms/Mpx. Nor is an animation frame waited on between frames,
  since a page opened in a background tab never gets one.
- **The verdict is kept.** In localStorage against the adapter's key, with
  the scale the pacer later settles on, for thirty days; the next visit
  opens at that scale before its first frame and measures again, cheaply.

Measured on the Mac mini at 1643×1095: the chess sketch in artshape 16–17
ms/Mpx, four frames in 220 ms; the chess game's own scene 8–11 ms/Mpx in
110 ms — and 25 ms/Mpx when a verdict was taken in final by mistake, which
is why the game drops back to draft before it measures. A planted verdict
of 90 ms/Mpx at a scale of 0.6 opened the page at 985×657 and, measured
honestly, climbed straight back to 1.

The chess game has a picker for it — `auto`, `fast`, `balanced`, `fine` —
where it had `draft` and a detail of 0.5 written in and no lever at all:
`fast` is draft at a detail of 0.35 and 70% of the pixels (43.6k unique
triangles against 58.9k), `fine` is final at full detail (112k), `auto`
is whichever the machine measures itself into. A change of detail casts
every man again.

### The ladder

The pacer moved only pixels, only while the camera moved, and stopped at
half. Before choosing what else a frame could give up, the frame was
measured — the chess sketch at 1.8 Mpx on the Mac mini, fenced, the median
of six:

| | ms/Mpx |
| --- | --- |
| as drawn | 14.9 |
| contact occlusion off | 15.1 (nothing) |
| key's shadow hard (no blocker search) | 11.1 |
| key off | 8.5 |
| rosette, as drawn | 6.2 |

And three sizes of the same frame put the fixed cost at 8–9 ms for the
chess sketch's 1.3M triangles against 5.5 for the rosette's 4.5k: the
triangles are the floor, the soft shadow is nearly half of what a pixel
costs, and the contact pass is free. So the rungs, in the order they are
taken once the scale has reached its floor of 0.35
(`render/calibrate.ts`, `Ladder`, `RUNGS`):

1. **Supersample** off — four times the pixels of a final frame at rest.
2. **Shadows** at a quarter of their taps — the key's, the rig's and the
   local lights' blocker search and filter, from a `shadowTaps` fraction
   in the frame uniform (it sits in what was padding before the rig
   array), never below four. The rosette went from 6.2 to 3.8 ms/Mpx.
3. **Contact** pass off — one pass over every triangle, for the vertex
   bound machine rather than this one.
4. **Detail** at 0.7 of the page's own — the triangles themselves, which
   the page recasts (`viewer.onDetail`, `viewer.detailFactor`): the
   rosette from 4,468 unique triangles to 2,888, the chess game's set
   from 58.9k to 43.7k.

Going down is quick — a frame over its budget steps the scale by the
square root of how far, and at the floor takes a rung and sets the scale
back to 0.7 for the frames to correct from. Coming up is guarded twice: a
rung is given back only after the scale has stood at full for 1.5 s, and
after a hold that doubles each time a rung is taken, from 2 s to 64 s, so
a machine on the edge settles low rather than flickering. Any run of
consecutive frames is timed by its gaps as before, whether the camera or
the men are what moves; a frame drawn on its own — the view still, a
piece just rebuilt — is fenced, and over 250 ms brings the ladder down
too. A hidden page fences nothing, since its timers would time the
browser's throttling. The position, scale and rung, is kept with the
verdict.

Watched on the Mac mini with the still budget forced to nothing: scale
1 → 0.5 → 0.35, then supersample, shadows, contact, detail, each with the
scale reset to 0.7 and brought back to the floor by the next frame; and
with frames driven at 10 ms, back up the same way, a rung every 2.4 s.

### Run on a slow machine, before there was one

Both pages were then run headless in Chrome on SwiftShader — software
WebGPU, `--use-angle=swiftshader --enable-unsafe-swiftshader`, which
reports itself as a fallback adapter — by a Playwright script that
opens the page, turns the view every four seconds and reads the viewer's
state. It measured **2800–4600 ms/Mpx**, some two hundred times the
desktop, and the chain held: the verdict, the chess game's `fast` tier,
the ladder to its bottom in under a minute, no GPU error. It also showed
what a first run on a slow machine would have: a fallback adapter is
slow before it is measured, so without a kept verdict it now opens at
the floor and two rungs down; four calibration frames at full scale held
the page for thirteen seconds, so the calibration stops after one
measured frame once its frames have taken 1.5 s together; the size
guard had judged the already-scaled canvas, so a page that opened at the
floor was never measured, and it judges the full-scale frame now; and a
still frame's fence from before a calibration resolved in the middle of
it and stepped the scale under the frames being measured, which the
report below caught.

Left for the laptop itself: the first frame on SwiftShader came 17 s in,
behind the occlusion, probe and local-shadow bakes that queue ahead of
it, whose chunks are sized to a fixed triangle budget. On a machine ten
times slower than the desktop that is a second or two; the bakes'
budgets should follow the verdict, once one says how far off that is.

### The wait for the first frame

On the Windows laptop the pages ran well enough once running; what
they did badly was start. The panel appears, then nothing, while the
device comes up, the piece is built, and — on a driver that compiles a
pipeline when it is first drawn with, which D3D12 is — every shader
compiles behind the first frame. Both pages now show a ring over the
stage that says which of those it is waiting on, gone when the first
frame lands; the viewer fences that frame, never judging it (a
compile is not a frame cost, and the ladder must not step for it),
and the report's `startup:` line gives the page's marks — device,
built, first frame — with how long the first frame took after its
submit. On the Mac the whole of it is 0.26 s; on SwiftShader the
first frame lands 4 s after its submit. Deferring the probe to the
second frame was tried and moved that by nothing, so it was not
kept; what the laptop's report says will decide what is next.

### The pipelines compiled together

The worst case for the laptop, assumed rather than measured: a driver
that compiles every shader behind the first frame, one after another.
Every pipeline in the renderer was made with `createRenderPipeline`,
which the browser compiles on the GPU process's own thread in the
order asked, and on D3D12 each is HLSL through the shader compiler.
Twenty-nine of them, across seven files, are now asked for with the
async call, which compiles them on a pool of threads at once, and
`Renderer.ready` resolves when the last is in — the renderer's nine,
the film's six, the contact occlusion's two, the cushion's, the
environment's six and the occlusion bake's three; the tracer's, made
when tracing is first asked for, compiles the same way. Until then
`render` draws nothing and the frame stays due, the film's bind groups
follow its `ready`, and the bakes wait for theirs only the first time:
once compiled they encode and submit before returning, as a caller that
draws with the environment straight after relies on — the first
version deferred them always, and a frame submitted right after
`setEnvironment` saw a black sky, which two GPU tests caught.

On the Mac the first frame lands 21 ms after its submit where it landed
75, and the chess set's 33 where it landed 200; the page's first frame
is at 0.16 s where it was 0.28. SwiftShader compiles the lot in 1.2 s
and submits its first frame at 2.5 s — and that frame lands fifteen
seconds later, behind the key's shadow, the probe's twelve views and
the bake's first chunk, which on a software renderer is what a first
frame costs. So the compile is out of the way, and what is left on the
slowest machine is the bakes ahead of the first frame; their budgets
following the verdict is still the open item. The calibration waits
for the first frame now as well as the pipelines: started the moment
they compiled, its frames queued in front of the loop's own.

### The bakes follow the verdict

The bakes are not frames: they run once a scene or a light changes, and
on a slow machine they are what stands between the page and its first
frame — and what one chunk of them takes is what a driver's watchdog
measures, two seconds on Windows before the device is lost. Every budget
in them was a constant. Now `slownessOf(msPerMpx)` puts the machine at
1 (the desktop, 10 ms/Mpx) to 64, and `budgetsFor` brings the counts
and sizes down by its square root and a chunk's triangle budget by the
whole of it, with floors under everything (`render/calibrate.ts`):

| | desktop | 16× slower | floor |
| --- | --- | --- | --- |
| occlusion directions, draft/final | 64 / 256 | 16 / 64 | 16 / 64 |
| occlusion depth map | 1024 / 2048 | 256 / 512 | 256 / 512 |
| triangle-draws a chunk | 12M | 0.75M | 0.5M |
| probe face, bounces | 256², 2 | 64², 1 | 64², 1 |
| environment face | 512 | 128 | 128 |
| key shadow map | 2048 | 512 | 512 |

`Renderer.setSlowness` reallocates the probe and the key's shadow map
when their sizes change and bakes the sky again at its new size; the
viewer sets it from a kept verdict before the first bake, from the
fallback flag when there is no verdict, and from the calibration
otherwise. The report has a `bakes:` line.

Measured on SwiftShader with each bake fenced on its own, the chess set
at the ladder's floor: the environment 3.7 s → 1 s, the probe's share
of a frame 1.85 s → 0.2 s, the occlusion 235 → 70 ms. And the same
measurement found what the first frame there actually is: a frame
takes 0.85 s warm and the first one thirty, whatever the budgets,
because SwiftShader compiles each shader again at its first draw. That
is SwiftShader's; D3D12 compiles at pipeline creation, which is now off
the main thread and in parallel. So the software renderer has said all
it can about the laptop, and the laptop's own report is what is left.

### The tracer, loaded when it is asked for

Groundwork for taking the renderer out into its own repository, and
worth having on its own. The path tracer, its BVH and the worker that
builds one are a third of the render code and nothing outside `render/`
imports them, but `render()` called `traceFrameStep()` unconditionally,
so every program that used the renderer carried them whether or not it
would ever trace a frame. They are fetched now with `import()` on the
first traced frame: `Renderer.loadTraceModule` runs once, the frame it
was asked on draws in raster, and the import marks a frame due when it
lands — the same shape as the tracer's own pipeline compiling, which
that frame already waited through. A failed fetch is not retried until
traced quality is asked for again, so a blip costs an attempt and not a
loop.

The main bundle falls from 965 to 917 kB (303 to 289 kB gzipped); the
tracer becomes a 46 kB chunk and the BVH a 5 kB one, fetched on demand.
Watched in the page: nothing tracer-shaped is fetched at all until the
quality picker is moved to traced, and then both arrive and the
accumulation starts.

What it was for: the chess game had deleted the tracer from its vendored
copy, which is why `render/renderer.ts` diverged by 156 lines and every
change to it this month had to be applied to the game by hand rather
than copied. The game now vendors the three files it will never load,
and every file under `vendor/artshape/render` is byte-identical to
artshape's. One divergence is left in the whole copy: `dsl/index.ts`
defaults `compile()`'s `resolve` to the page's own example sketches,
which is the library reaching up into the application. That default
should go when the split happens — `spike/validate.ts` and the examples
test rely on it and would pass a `resolve` instead.

### A rung for the table's reflection, September 2026

A spike for a game renderer measured what the shader costs on the pixels
it covers — about 11 ms a megapixel, where a 1080p frame at 60 fps can
afford 4.8 — and then cut parts out of it to find where that goes. Two
things were three quarters of it: the table reflected in a glossy face
(`seen`, ~4–6 ms/Mpx) and the key's soft shadow (~4.7). Neither is the
material model, which with those gone costs about 2.7.

So the reflection became the ladder's second rung, above the shadow taps:
it saves as much and gives up less, because what it falls back to is the
probe's own reading of the same table — which is what every reflection
was before the table became geometry.

**The rung had to be a shader permutation, not a uniform.** Written first
as a flag in the frame uniform, it saved nothing at all: measured
interleaved against itself, 34.65 ms with the reflection against 35.50 ms
without it, which is noise. The same cut made by removing the code saved
5.4 ms/Mpx in the same session. A branch the compiler cannot fold leaves
the code resident, and on this GPU residency is most of the cost. So
`pbrSource({ reflectTable })` puts a module-scope `const` in front of the
shader and the renderer builds both permutations at startup, alongside
every other pipeline and at no wall-clock cost; `setEconomy` swaps between
them. Through the library's own API the rung now saves **4.6 ms/Mpx**.

Two things follow that are worth remembering. The first is that the
guarded features are not free either: the relief, pattern and lettering
height fields are each behind `material.relief > 0.0` and its like, and
never run for a plain metal — and compiling them out still saved 1.1
ms/Mpx.

The second was written here as a suspicion and turned out to be wrong, so
it is recorded as a correction. The contact rung looked like a uniform
flag of the same worthless kind, and a measurement appeared to agree. That
measurement was void: it stubbed `contactAt` while the renderer had
contact switched off, so `frame.aoOn` was already 0 and the stub removed
nothing. Measured properly, with the passes running and `aoOn` at 1,
compiling `contactAt` out saves **-0.22 ms/Mpx** — nothing, and rightly:
it is one bilinear read of a half-resolution r8, with no loop and nothing
held live across it. There is nothing there to recover.

The contact rung is not a shader flag at all. What it removes is the
depth prepass over every triangle and the occlusion passes that follow,
and that is real work: **0.75 ms a frame on a slab of two thousand
triangles, 1.5 ms on a piece of four hundred thousand.** It scales with
geometry where the reflection rung scales with pixels, which is a useful
pair to have on the ladder. It is already implemented correctly and
should be left alone.

### The report

`viewer.report()` is everything the viewer knows about the machine, as
text: browser, adapter, screen and canvas and the tick, the verdict,
where the ladder stands and what it has given up, the last frames'
times (in runs, and fenced when still) as min/median/max, and a journal
— the adapter at start, each calibration's frames, and every step of the
ladder with what moved it. Clicking the `gpu` row in artshape's stats,
or the note under the chess game's picker, copies it. One paste from a
machine that is elsewhere is meant to say whether the 40 ms/Mpx line
for `fast` and the 250 ms still budget are right.

## The renderer taken out, September 2026

The chess game had vendored a copy of the renderer, and keeping it
current was the month's steadiest cost: every change to `renderer.ts`
was applied twice, the second time by hand. INTENT had said since it was
written that the renderer is a library as well as a page; the game was
the proof, so it became one.

`artshape-render` holds `src/{gpu,geom,mesh,parts,pattern,assembly,
render,dsl}` — 23,800 lines and 880 node tests and 28 GPU ones, with one
dependency, earcut. What stayed here is the application: the editor, the
catalogue of examples, the spike scripts and the page, 151 tests and the
CodeMirror packages. Both this project and the game consume the library
as a git dependency, `npm link`ed against a local checkout while both are
being worked on.

Three things had to change to make the split honest:

- **`compile()` no longer falls back to a catalogue of examples.** The
  language defaulting `resolve` to the page's own sketches was the library
  reaching up into the application. Callers pass a resolver now; the
  examples test and `spike/validate.ts` were the two that had leaned on
  the default, and the render tests that drew an example keep their own
  fixtures.
- **The workers are made by the library.** `new URL(..., import.meta.url)`
  resolves against the file it is written in, so the body counter
  constructed from `main.ts` would have looked for the worker beside the
  page's own sources. `assembly/connectivity.client.ts` makes it, as
  `render/renderer.ts` already made the traced scene's.
- **It ships TypeScript, not a build.** A build was the plan until the
  workers made it untenable: `tsc` leaves `new URL('./scene.worker.ts')`
  as it found it, and there is no `.ts` beside the emitted `.js` to
  resolve. Both consumers are Vite projects with the same tsconfig, so
  they compile the sources directly — `optimizeDeps.exclude` so the
  package is transformed rather than pre-bundled, and `server.fs.allow`
  so a linked checkout outside the project root can be served in dev.
  That last one is the only friction the split added, and only when
  linked.

Nothing about the pictures changed, and the builds say so: chess's bundle
came out at the same 365.32 kB with the same hash as before the move, and
artshape's within twenty bytes. Verified in both pages that the two
workers load from the package and do their work — the body count fills in,
and a traced view accumulates 84 samples.

## A game drawn on it, September 2026

`artshape-render/src/game/` had a renderer, an API and thirty-eight passing
GPU tests, and had never drawn a game. An arena demo — a twin-stick shooter,
in its own repo at `~/projects/arena` — was built on it to find out what was
missing. Four things were.

Three were the library's. The material was one albedo and one roughness in
the frame uniform, which is fine for a test drawing one kind of thing and
useless for an arena wanting a dark floor, a gold player and enemies that
flash white when hit; colour and roughness moved to a second instance
buffer, kept apart from the matrix so that moving a thing every frame and
recolouring a few things occasionally stay separate writes. Effect layers
had one colour for the whole batch, so a white muzzle flash, a cyan trail
and an orange explosion in the same frame were three draws or one colour;
colour and a falloff exponent moved onto the quad, and the batch uniform
picked up the viewport aspect, because a quad square in clip space is an
ellipse on a wide screen. And the frame's clear was hardcoded at 0.02 grey —
the environment lights the material but is never drawn, so that value is the
whole sky past the arena's edge. It joined the look. Tagged v0.3.0.

The fourth was the demo's, and worth recording because it is a class of bug
the still-life renderer cannot have: the camera distance was hardcoded, which
cropped the near corners on a window the wrong shape, which in a game where
enemies come in from the edges means being killed by something that was never
on screen. It is solved for by projecting the arena's corners on every resize.

**What a game frame costs.** At 1920×1080, fenced on the queue, medians of
five runs of 120 frames:

| scene | lights | ms |
| --- | ---: | ---: |
| empty arena | 18 | 0.64 |
| 20 enemies | 37 | 1.05 |
| 70 enemies | 90 | 1.91 |
| 140 enemies | 146 | 3.12 |
| 140 enemies, points off | — | 0.29 |
| 140 enemies, effects off | 146 | 3.14 |

The point-light loop is 2.8 ms of the 3.1, about 0.019 ms a light; the
additive effect stage does not clear the noise. That is a fifth of a 60 fps
frame for a hundred and forty movers and a hundred and forty-six moving
lights, and it confirms the spike's ceiling from the other direction: the
forward loop has room for several hundred more before tiles or clusters are
worth their complexity.

Two measurement traps caught in the doing, both already known and both still
effective. A tab the browser is not compositing stops calling
`requestAnimationFrame`, so the demo's own frame counter read 39 fps while
the fenced measurement said 3 ms — and a `await requestAnimationFrame` in the
loading sequence hung forever for the same reason. And a hidden pane lays its
canvas out at nothing, so the first fenced run measured a one-pixel frame and
reported the driver's overhead as the scene's cost; `measure()` sizes the
target explicitly now.

The demo does not use the calibrator or the quality ladder. Every number
above is a Mac mini and every one is fill-bound, which is exactly the shape
of machine the Windows laptop is worst at. Still not run there.

**Made into a game.** Asteroids handling — turn, thrust along the nose,
momentum with drag as an exponential rate so it does not depend on the frame
rate, walls that give back half of what they take, and the ship's velocity
carried into its shots. That needed a hull with a direction, so the player is
a triangular plate that banks into a turn with the stone riding on top of it;
a gem alone read as a blob from overhead and gave no way to tell where the
nose was pointing.

Then the arena went to nearly three times the floor, because at the old size
a ship at full speed crossed it in two seconds. Which broke the camera: a
fixed frame that fits an arena that size makes the ship four percent of the
width and wastes every reflective surface in the scene on something too small
to see. So it follows the ship, on a leash whose length is how much of the
arena is off screen — at the fitted distance the leash is zero and the camera
sits dead centre, and it lengthens in proportion as you zoom in. Zooming out
is the overview mode rather than there being one. The fit solves for exactly
the point the camera looks at when fully out, so "nothing arrives unseen" is
a property and not a hope; it is checked by projecting all eight arena
corners with the ship jammed in a far corner.

Costs at 1080p after the growth, medians of five runs: 1.25 ms empty at 22
lights, 4.82 at 140 enemies and 150 lights, 4.89 with the pool of 220 full —
the last two match because only the first 128 enemies carry a light. The
point loop is 4.5 of the 4.9, so 0.031 ms a light with the bigger ambient
wash. The CPU is not the problem: one step with 220 enemies is 0.139 ms
including forty-eight thousand separation tests.

Three notes for anyone building the next thing on this path. Colour and
roughness per placement earned their keep immediately — the ship, the posts,
the floor and enemies that flash white when hit are one pass. So did colour
per effect quad: a blue thrust plume, cyan trails, a white muzzle flash and
orange explosions are one draw. And the ladder still has nothing to do here,
because the honest answer at these numbers is that a 60 fps frame has three
quarters of itself left over.

## A unit for the game path, September 2026

`render/` was given `mmPerUnit` when it became a library; `game/` never was,
and a survey found what that cost. Its fixed sizes were written as bare
numbers in a scale nobody had named: a spotlight's shadow map started twenty
world units from the lamp, the soft kernel's bias was a constant 0.15 (that
near plane times the angle a texel spans), gravity defaulted to 9.81 with a
comment saying it was "a metre's worth", and three floors — the fog's reach
and height, the look's `falloffHalf`, in the shader as well as on the CPU —
clamped a length to at least one world unit. The arena had already paid twice
for this and fixed it by hand each time: `renderer.gravity = 9810`, and a
`falloffHalf` of 900 with the comment "rather than the library's 50".

`GameRenderer` now takes `mmPerUnit` as its fifth argument and converts what
it fixes itself: the spot near plane through `mm(20)`, the soft bias as that
near plane times the texel angle (computed and passed in a new `spotSoft` slot
of the shadow uniform, since a length cannot be a shader constant), gravity
through `mm(9810)`, and the opening look and fog through `defaultLook()` and
`noFog()`. The floors became 1e-6, which is nothing in any unit; the spot's
frustum floors became fractions of its reach, and its default near plane a
three-hundredth of it — which is exactly the old twenty at the arena's 6.5 m
lamp, so nothing in millimetres moved. The fog's density and the look's
`spotSoftness` are per length and convert the other way, and now say so.

**What it was worth.** `units.gpu.test.ts` draws a lamp over a slab over a
floor, in mist, in millimetres and in metres: mean absolute difference 0.001
of a level. The same metre world drawn by a renderer not told the unit differs
by 8.9 — and the frame shows why, because the slab casts no shadow at all: a
near plane of twenty metres is past the whole scene. That is the bug a
metre-scale consumer would have hit on its first spotlight, with no symptom
beyond a missing shadow. 920 node tests and 71 GPU tests pass; the arena,
which works in millimetres, draws the same as before.

## A lamp that stands in the scene, September 2026

The still-life path's lights have all been in the sky: the key and the rig
are discs at an elevation and an azimuth, which is right for a studio and has
nothing to say about a lamp leaned over a bench. `render/` now takes either —
a `RigLight` given `at` hangs there instead, points at what it is told to,
throws a cone with a soft edge, falls away with the square of the distance
and ends at its reach, and its `size` becomes the shade's radius in world
units so its penumbra widens across the piece. Its shadow is a perspective
map in the rig's own array, read through the same lookup, which now divides
by w — exactly one for an orthographic map, so the sky's discs are untouched.

The tracer takes the same lamp as a sphere of light with a cone mask and the
same three terms, and `lamp.gpu.test.ts` holds the two together to within
eight levels at the pool, the shadow, its mirror in the pool, and outside the
cone. That test found two faults nothing else would have, both of them places
where the raster quietly did nothing:

- **A rig light did not cast unless the key was lit.** `shadowOn` was the
  key's strength alone. A scene lit by a bench lamp with the key turned down
  threw no shadow of any kind, which reads as a broken map rather than as a
  switch left off.
- **A perspective map wants its bias in its own depth.** The figure the sky's
  orthographic maps use is worth a few world units close to a lamp and some
  tens further out, so the shadow lifted off the table and started six
  millimetres late. The lamp carries `depthScale` — near·far/(far−near) — and
  the shader divides it by the squared distance. Putting the old bias back
  moves the near half of the shadow by 28 levels against the tracer, which is
  what says the conversion is load-bearing rather than tidy.

The way both were found is worth keeping: profile a line of table across the
shadow and print raster and traced side by side. Both showed as a run of
pixels disagreeing by twenty or thirty levels while the rest of the line
agreed to within four.

**In the page.** The rig presets moved out of `main.ts` into `rigs.ts`, where
they can be tested, and gained two that are lamps: *bench lamp*, leaned over
the work from the key's side, and *case spot*, narrow and nearly overhead for
a piece on a stand. Both take the piece's own extent and hang against it, so
one preset works over a ring and over a tiara — a lamp two hundred
millimetres over a brooch is a bench lamp, and the same two hundred over a
tiara is a light in the ceiling. The `display` example names them, since it is
the sketch they were drawn for.

Taken from the chess set, which wanted its photograph lit by the pendant it
is played under rather than by a studio bench rig. Library v0.13.0.

## The stones, September 2026

A third consumer, [heist](https://github.com/onion2k/heist): a gemmologist's
bench that puts one cut stone under the tracer and lays over it everything
that can be measured off the mesh — the facets read back from the fans the
builder emits, the trade's proportions, a weight in carats from the closed
volume. Three things in the library came of looking that hard at a stone.

**The trace could not converge.** The viewer's pacing judged a traced still's
sample-a-frame as a slow run: 32 ms a sample against a 31 ms threshold at
1.1 Mpx on an M-series laptop stepped the ladder down, the step resized the
targets, the resize changed the frame's aspect by a rounding, and that
restarted the accumulation — every 300 ms, the scale falling from 0.66 to
0.46 while the count never passed a handful. A traced still is now neither
paced nor fenced. The same machine reaches 1024 samples in about forty
seconds. Library v0.13.2.

**A stone's paths were cut short.** A path in a diamond makes three to five
reflections inside before it finds a facet it can leave by; at the ordinary
six bounces the pavilion went dark. Paths at or inside a stone now run to
sixteen. A 6.5 mm brilliant in diamond on slate, the mean over a block of the
crown at 48 samples: 98.6 at six bounces, 114.5 at sixteen, 116.9 at
twenty-four, and a GPU test holds both the gain and the settling. Library
v0.13.3.

**The brilliant was not a brilliant.** Built from an outline and tiers it
came out as 129 triangles with a crown angle of 30° nobody chose. The round
and the oval are now laid out as a cutter lays them: the bezel's plane set by
the crown angle through the girdle edge and the table vertex, the star tips
and upper halves on it; the mains' plane by the pavilion angle down to the
culet, the lower halves on that. Laid out on a circle and scaled along the
length, so an oval's facets stay planes. `gem` takes `crownAngle`,
`pavilionAngle`, `star`, `lowerHalf` and `culet`, with Tolkowsky's as the
defaults. A 6.5 mm round: 73 facets — the trade's 57 and sixteen round the
girdle — a 56 % table, 61.2 % depth, bezels at 34.5°, mains at 40.75°,
1.02 ct in diamond where it weighed 0.90. The pear, marquise and trillion
keep their tiers. Library v0.14.0.

**And what a stone's bounces cost.** Measured at 1024², median milliseconds
a traced sample: a ring with a 7 mm diamond 9.10 at six bounces and 10.80 at
sixteen, a fifth more; a stone alone half again; a bead with no stone the
same either way. A fifth more on every sketch with a stone, for a pavilion
this sketchbook was living with, is the consumer's call and not the
library's: the budget became `RendererOptions.gemBounces`, six unless asked,
and heist asks for sixteen. The rule under it — a measured property is
data, a consumer's realism is a permutation — went into INTENT and the
library's README, and a test in the library now hashes the shaders a
default build compiles, so a permutation that leaks a line into them is
caught. Library v0.14.1.

**Every cut a cutter has a name for.** The gem part's engine — an outline
and a stack of tiers — now takes a polygon as an outline as readily as a
curve, and any of fourteen tier stacks as a style, and builds thirty-three
cuts from them: the brilliants to the princess and radiant, the old
European and old mine with their open culets, the step cuts to the asscher
and the French cut, the calibrated shapes from the kite to the half-moon,
and the rose, the briolette, the checkerboard and the lens. A sketch may
ask for any of them by name. Heist keeps the sheets. Library v0.15.0, which
this sketchbook pins from here.

## A number that moves the piece, December 2026

Dragging a number was meant to rebuild the piece as it went, and did not.
Every edit put the rebuild off by 120 ms, which is right for typing, where
a half-typed word does not compile; a drag never pauses that long, so two
seconds of dragging drew nothing until the hand stopped. A scrub is now
built at once, at most once a frame, and typing still waits
(`editor/rebuild.ts`).

Measured with a real drag in headless Chrome at 1400×1000, on the Mac mini,
with another session's browsers on the same GPU, so the figures lean slow:

| | pieces a second, before | after | edit to drawn |
| --- | --- | --- | --- |
| rosette | 0 | 60 | 8 ms |
| boutique | 0 | 60 | 28–33 ms |
| chess | 0 | 42 | 122 ms |

Over six seconds the last third of the drag was drawn as promptly as the
first, so nothing queues up behind the hand, and the ladder did not move.

**Waiting for the GPU was tried and taken out.** The plan was to hold each
build until the last piece had been drawn, to stop frames queueing. It
brought the chess set down to 7 pieces a second and drew each no sooner;
two and three in flight fell between. The browser already holds the frames
back when the GPU is behind. On SwiftShader, some two hundred times slower,
a drag is a slide show, about one and a half pieces a second and the page
slow to answer the mouse, but the device is kept and the GPU is idle again
0.7 s after the button comes up. A real slow laptop has not been tried.

**The body counter, in the library, v0.49.1.** It took 36
seconds on the cherry in its worker, and an edit made meanwhile waited for
it. Two things were most of that: looking for parts buried in other parts
read every triangle of the piece for every pair, and triangles that shared
a cell were tested in full however far apart. With each part's own range
and box, and a box for each triangle, the cherry takes 1.8 s, the hydrangea
0.35 for 7.4 and the chess set 0.7 for 6.3. Of the eighty-three sketches
eighty-two answer exactly as before; the cherry goes from 82 bodies to 83,
since a petal had been counted as joined to a speck of solder six
millimetres off. In the page the cherry is counted 1.8 s after it is picked,
where v0.15.0 took 34.9.

The pin goes from v0.15.0 to v0.49.1 for it, and nearly all of what lies
between is the game path's. The pictures here were compared across the two:
they differ by no more than v0.15.0 differs from itself between one load of
the page and the next. The one change to what is drawn is in Firefox, where
the environment now bakes at all.

## Sharp at rest, traced sooner, and the grain put right, December 2026

Three things found by asking what would make the page faster or better to
look at. All three are options of the library's from v0.52.0, off unless
asked, and this page asks for them; the pin goes from v0.49.1 to it, and what
else lies between is the game path's. Measured headless on the M4 Pro at 1360×600, dpr 2.

**A still view was drawn at whatever the last orbit, or the last bake, had
left the ladder at.** The frames drawn while the occlusion bakes were timed
as the piece's own, so in final all ten sketches tried came to rest below
full, neon at 0.35 of the scale and chess at 0.59, and stayed there until
the view was moved. Now a view nothing has stirred for 150 ms is drawn
whole, supersampled in final, if one such frame fits in a quarter of a
second, and as large as fits if not; and the ladder is not judged by a still
view's frames while a bake is landing. The sharp frame is asked for 170 to
240 ms after the camera stops. A second and a half after an orbit in final:

| | before | after |
| --- | --- | --- |
| ring | 13.06 Mpx | 13.06 Mpx |
| hydrangea | 2.42 | 13.06 |
| chess | 1.06 | 13.06 |
| neon | 0.61 | 13.06 once, then 3.26 |

Neon's supersampled frame takes 306 ms, which is over; drawn, it is kept, and
the next rest goes without the supersample and gives up no scale. In draft neon goes from 0.70 Mpx to 1.80, and the rest were at 1.80 already.
What it costs: the picture sharpens once the bakes are in, about four seconds
after a heavy sketch is picked in final, and neon's take two seconds longer for
its frames being larger meanwhile. And the ladder, no longer brought down by
the bakes, finds an orbit's level during the first orbit of a heavy piece:
chess ran at a median of 32.7 ms in its first and 30.3 by its third, against
27.7 before, with a frame or two of 70.

**The tracer took one band a frame, and left the GPU idle for the rest of
it.** It now takes as much as the GPU keeps up with, and is the same picture
to the bit. A full 1024 samples at 3.26 Mpx:

| | before | after |
| --- | --- | --- |
| ring | 51 s | 16–17 s |
| chess | 51 s | 20–22 s |

The page ticks at 60 Hz throughout. **Scaling the next frame from the last
one's time was tried and taken out:** it made chess slower than it had been.
A GPU with little to do lowers its clock, so one band and two came back in
the same 17 ms or so, and the time said there was no room when two thirds of
it was free. It is found by trying instead: more while frames come back on
time, less when one is late.

**The grain was added to the light, before the display's curve,** which is
steepest at black: the page's dark corner, 6 levels without grain, came out at
12.2 with single pixels at 34. On the finished picture it is 6.4, with nothing
over 10. The slider means what it did in the middle tones and less in the
shadows, so a piece whose grain was set by eye against a dark page may want
more of it.

A size given to a canvas wipes it, and the ladder gives one just after a frame
is drawn, so a step leaves the canvas empty for a tick. Chrome was never seen
to show it: of some hundred and forty-six frames it presented through fifteen
steps none was dark. This page now gives the size before the next frame is
drawn.

On SwiftShader, two hundred times slower, before and after are alike: the
device is kept, the trace stays at one band, and the ladder is where it was.
The view had not come to rest there within a minute, so what a very slow
machine draws at rest is held by the arithmetic's tests and has not been
seen. A real slow laptop has not been tried.

## The table baked, final traced, and a picture to keep, December 2026

Three things, each an option in the library from v0.53.0 that nobody else is
given unasked. Measured headless on the M4 Pro.

**The table's light was worked out at every pixel of it, every frame,** and
again wherever polished metal reflects the table, though nothing about it
changes until a light or the piece does. It is baked now, once, into a map
over the table (`bakedTable`). A draft frame at 1.80 Mpx, in milliseconds,
the medians of seven runs of eight taken in turn; a build against itself
differs by up to 3%:

| | before | after | | a light dragged |
| --- | --- | --- | --- | --- |
| rosette | 7.6 | 6.2 | −18% | +10% |
| ring | 9.6 | 7.3 | −24% | −7% |
| boutique | 16.1 | 14.9 | −7 to −10% | +6% |
| chess | 23.8 | 20.0 | −16 to −19% | −8% |

The stand-in timed before it was built had said 17 to 26. With time to take
more taps than a frame can, the finished map is nearer the tracer in a wide
shadow as well, and has less grain in it.

**Final gives a still view to the tracer** (`traceAtRest`). The drawn frame
stands until the trace has 64 samples, and the trace comes in over it in
350 ms. Seconds from picking final, at 3.26 Mpx:

| | drawn | trace shown | finished |
| --- | --- | --- | --- |
| rosette | 1.5 | 2.6 | 13.9 |
| ring | 1.0 | 2.4 | 19.8 |
| chess | 3.8 | 5.4 | 25.5 |
| boutique | 4.2 | 6.6 | 34.6 |

Let go of an orbit and it is back in 2.6 to 3.8 s. Draft never does it: draft
is for working. A view with anchors, a selection, the focus helper or a debug
view on it stays drawn, since the tracer has none of them.

Four things in the tracer had to be put right before it could be shown unasked.
The first three (`cleanTrace`, `brushedTrace`) cost 8 to 14% more a sample, and
the fourth (`seatedStones`) about 5:

- *Speckles,* which more samples hardly remove. Dots left at 256 samples:
  rosette 119 to 66, ring 182 to 34, boutique 185 to 104, chess 221 to 124.
  The price is that the gleam metal throws on a table is a little softer.
- *Enamel over polished metal was nearly black:* 0.067 where the same glaze
  over satin gave 0.644. The metal was taken for a mirror, and its colour
  never chosen. The library's default tracer still does this.
- *Brushed metal had lost its streaks.* The grain's direction is kept at each
  corner of the mesh. Kept by the triangle, it drew a sawtooth on an axe.
- *Set stones had lost their colour.* A loose sapphire traced as it was drawn,
  but one sunk in dark wood had under 3 levels more blue than red where the
  loose one had 30. A stone is fastened by its girdle, so its lower half
  stands in the same place as the metal, and a path inside the stone met the
  metal. Inside a stone there is now only that stone, as if a seat had been
  cut for it: 27. Sixteen bounces in place of six had made no difference.
  Cutting away the table as well let light up through a cushion, 15 levels
  where there had been 2, so the table is left as it is.

All 84 sketches were traced and compared with final, before the stones were
put right; the ones with stones were looked at again after.

**Save picture** traces the view at 3840 pixels across and 512 samples, and
downloads a PNG of about 11 MB: 11 s for the rosette, 17 for the ring. The
piece is built at full detail for it whatever the page is set to, since
draft's half as many segments are straight lines round a ring at that size.
Bloom's reach is a fixed number of halvings, so its glow is narrower in a
picture than on the page.

A single part from the picker showed *export*, which would have written some
other sketch's text. It does not now.

## Parts cast into each other, December 2026

Close to, many of the pieces were plainly a collection of parts: branches left
a trunk at a hard V with a step in it, a setting stood on its band, a leaflet
was pushed into its stem. The one join there was, a bead of solder, was laid
only where a sketch said `fasten`. Now a sketch can say how its parts are
joined:

    joins cast          parts of one metal flow into each other, as in one casting
    joins cast 0.5      the same, half as strong
    joins soldered      as it was, and what a sketch gets that says nothing

It is in the library from v0.54.0, which the page is pinned to.

**The method** is a distance field's blend put onto the meshes there already
are. Near a crossing a part's triangles are cut finer and its vertices moved
onto one shape, the smooth minimum of every cast part's signed distance, which
is the same function whichever part asks, so the two surfaces meet and shade as
one. Everywhere else a part is the mesh it was. A blend is as wide as twice the
root of the two parts' thicknesses, times how squarely they cross, so it falls
to nothing where two wires run side by side. Stones, pearls, lights and
glazed faces are never moved, and two metals keep a crisp line and their
solder.

Tried and taken out: a new patch of surface laid over each join, which looked
right from a distance and wrinkled close to.

**It is worked out off the thread.** An edit puts up the plain parts at once,
as before, and the cast shape replaces them 0.3 s after the last edit. A number
dragged for two seconds put up 24 plain pieces and asked for no blend; one was
asked for when it was let go, and of 132 frames filmed none flashed. A saved
picture waits for the cast shape.

Milliseconds to blend, on one thread of an M4 Pro at the catalogue's density,
and the triangles drawn:

| | time | target | plain | cast |
| --- | --- | --- | --- | --- |
| ring | 70 | 1,000 | 5,838 | 15,608 |
| lily | 154 | 1,000 | 123,492 | 130,620 |
| fern | 224 | 1,000 | 113,168 | 123,742 |
| coral | 285 | 1,000 | 202,176 | 234,612 |
| rosette (0.5) | 91 | 3,000 | 74,736 | 139,280 |
| king (left soldered) | 693 | 3,000 | 39,000 | 204,080 |
| cherry | 712 | 3,000 | 591,264 | 756,168 |
| bonsai | 5,647 | 10,000 | 1,143,756 | 1,359,582 |
| boutique (left soldered) | 6,094 | 10,000 | 843,316 | 1,148,994 |

The triangles were twice that until they were timed. Cut evenly to a quarter of
the blend's width, eternity went from 13,000 to 432,000 and its frame took
twice as long. They are cut to a half first now, and to a quarter only where the
shape turns by nine degrees or goes under its neighbour, and no picture showed
the difference. Leaving out what is hidden under a neighbour was tried as well:
it saved up to a tenth more, and poppy counted as two bodies, so it is not done.

A moving frame, in milliseconds at the ladder's full scale (1.8 Mpx in draft,
3.26 in final), the median of 34, twice, against the page before it:

| | draft before | draft cast | final before | final cast |
| --- | --- | --- | --- | --- |
| ring | 8.0 | 6.1 | 9.6 | 10.1 |
| cherry | 9.2 | 10.1 | 21.1 | 23.0 |
| brooch | 7.8 | 9.4 | 11.8 | 13.5 |
| eternity | 7.7 | 12.2 | 10.2 | 14.8 |
| bonsai | 15.1 | 19.4 | 33.4 | 44.3 |

Ring and cherry were to be held to 10% and are. The other three are not:
eternity's sixty narrow blends cost it half as much again, and bonsai's 364
different meshes a third.

**Nineteen of the 83 sketches are cast,** each looked at before and after, close
to and whole. At 1: ring, display, signet, tiara, hoops, halo, coral, bonsai,
fern, lily, cherry, magnolia, dahlia, poppy and armillary. At 0.5: eternity,
brooch, rosette and snowdrop. The rest stay soldered because a blend made them
worse, or as good as no different:

- *It has edges that ought to be crisp:* the deco pieces, the tower, the clock, the
  mirror, the chess pieces and the weapons. A thin collar comes out ragged.
- *Its small parts melt:* the seeds of the daisy and the sunflower, digitalis's
  buds, the scales of the fabergé crown.
- *Its parts hardly cross, or lie nearly flush:* the leaves of crocus, bluebell,
  iris and tulip where they leave the ground. A blend can only be as good as the
  crossing it is given, and these sketches want drawing again before it would
  help them.
- *Its links are meant to be loose:* necklace, locket, riviere.
- *It takes too long:* bouquet (17 s) and seedhead (10 s).

Five sketches were changed as well. A branch now keeps more of its thickness to
its tip on coral, bonsai and cherry, since the next one starts at full size and
the blend cannot hide a step. The fern's crozier carries on from the end of its
stem, where it used to stand beside it, and the lily's stem reaches its flower
and its leaves stand round the stem where the stem is.

**The tracer took 256 different meshes at most,** and a cast bonsai has 364. Its
table grows with the piece now, to 4,096. Bonsai, coral and the ring were traced
and saved from the page.

Not right yet: after a picture is saved in draft, the plain piece shows for a
moment before the cast one is back.

## Open, from the first phase

- A cushion whose collar softens with the cloth rather than a fixed slope,
  and more sweep directions for its facets.
- An enamel's response to a local light: sixty percent over the tracer
  under a diode, where bare metal agrees; and a glowing part's mirror
  image in glossy enamel, which the raster lacks.
- Per-placement geometry variation is not possible while placements share a
  mesh; size varies through shrink, shape does not.
- The probe holds two bounces now but stands at one point; the piece
  reflected in the piece is still where the raster and the tracer differ
  most, with the metal's brightness under a studio's softboxes.
