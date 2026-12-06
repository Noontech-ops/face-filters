# Face Filters

Real-time AR face effects running entirely in the browser — no server, no install, no dependencies beyond a single CDN import.

Built on MediaPipe Face Mesh (468 landmarks per face, up to 2 simultaneous faces) with six distinct filter modes that demonstrate different computer vision and graphics techniques.

## Live

**https://noontech-ops.github.io/face-filters**

## Filters

| Filter | Technique |
|---|---|
| **Neon Wireframe** | Renders all 468 face mesh landmarks and edge connections with glow compositing — eyes in magenta, lips in hot pink, mesh in cyan |
| **Emotion Heatmap** | Detects happiness (smile ratio vs face width), surprise (brow raise × eye openness), and talking (mouth openness vs face height) — renders as radial gradient overlays mapped green→red by intensity |
| **Face Glitch** | Horizontal slice displacement modulated by expression intensity — includes RGB channel splitting via `screen` composite and scanline overlay |
| **Geometric Mask** | Voronoi-style tessellation using every other landmark as a site — samples average color from a 5×5 pixel neighborhood per cell, renders as hexagonal tiles with edge lines |
| **Age Warp** | Pixel displacement field with 10 anatomical zones (cheek droop, nasolabial fold, brow lowering, jaw droop, under-eye sag) — quadratic distance falloff, wrinkle line overlay for positive aging |
| **Face Swap** | Delaunay triangulation (Bowyer-Watson) of 43 face contour landmarks, then per-triangle affine texture warp between two detected faces using 2D matrix solve and canvas clip-path rendering |

## How it works

1. **Face detection**: MediaPipe FaceLandmarker (float16, GPU delegate) returns 468 3D landmark coordinates per face at ~30 fps
2. **Emotion analysis**: Geometric ratios between specific landmark pairs — smile width / face width, lip gap / face height, eyelid gap / eye width, brow-to-eye distance / face height — normalized and clamped to 0–1 scores
3. **Triangulation**: Bowyer-Watson incremental Delaunay via circumcircle containment test — used by face swap to build a triangle mesh from 43 contour landmarks, then compute affine transforms per triangle
4. **Age warp**: Builds a per-pixel displacement field from weighted anatomical zones, each with direction vectors and quadratic radial falloff, then applies inverse mapping with nearest-neighbor sampling
5. **Rendering**: All filters write directly to a 2D canvas context — no WebGL, no shader compilation, no framework

## Technical depth

- **Emotion detection** uses ratios rather than absolute distances, making it scale-invariant across face sizes and camera distances
- **Delaunay triangulation** implements the full Bowyer-Watson algorithm including super-triangle construction, circumcircle containment, boundary polygon extraction, and edge deduplication
- **Age warp zones** are anatomically motivated — cheek tissue droops vertically, nasolabial folds deepen diagonally, brows lower uniformly — each with tuned displacement vectors and weights
- **Face swap affine warp** solves a 2×3 matrix per triangle mapping source vertices to destination vertices, applied via `setTransform` within a `clip()` path for seamless compositing

## Run locally

Open `index.html` in any browser. No build step, no install.

## Tests

```
node test.js
```

495 tests covering emotion geometry (distance, face dimensions, smile ratio, mouth openness, eye openness, brow raise, composite analysis, edge cases), Delaunay triangulation (circumcircle containment, vertex counts, index bounds), mesh connection validation, and anatomical zone integrity.

## Stack

- MediaPipe Face Mesh (Tasks Vision v0.10.14)
- Canvas 2D — no WebGL, no Three.js, no framework
- Vanilla JS — no build step, no bundler, no npm

## License

MIT
