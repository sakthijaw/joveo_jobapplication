# Silk & Signal visual notes

The user requested premium parallax with transparent sculptural imagery. The built-in imagegen tool generated `frontend/public/images/silk-sculpture.png` with a true alpha channel. This is the editorial art plate, also used on the authentication and About pages. The live scene is implemented separately and its measured results will be recorded below.

## Generated asset prompt

Premium transparent PNG parallax sculpture: one flowing ivory silk ribbon twisting into an open S; satin folds, pearlescent lavender highlights, a translucent mint pearl at the lower right, and a restrained stream of tiny indigo spherical particles from the upper left. Luxury studio lighting, self-shadowing, tactile texture, full centred object, generous frame, transparent alpha, no floor, backdrop, text, cards or interface. Palette: ivory, #4338CA, #10A37F. Built-in imagegen mode, generated 2026-12-12. Original retained in the Codex generated-images library; project copy is self-contained.

## Parallax and motion

GSAP ScrollTrigger scrubs translate/rotate on the artwork, sample brief and offset cards. Each scope reverts on unmount. Lenis uses lerp 0.1 and the GSAP ticker. Section auras pause outside the viewport. Reduced motion disables scroll parallax and drifting auras. Entrance patterns alternate mask, horizontal slide, scale and rise.

## Measurements

Pending final production build and browser performance checks. Do not infer device FPS from synthetic rendering.

## Implemented renderer checkpoint

`SilkRibbon.tsx` uses one segmented plane with physical-material vertex displacement along a Catmull-Rom path, a single GPU Points stream, and a mint physical pearl. A local lightformer environment supplies highlights. Pointer damping is camera-only; visibility and document-hidden state pause the frame loop. Performance decline lowers DPR/particle count and then iridescence. The actual alpha frame is exported to `silk-scene-frame.png/.webp`. Preliminary development RAF cadence was approximately 124 fps, 87 at 4× CPU slowdown, with no recorded post-init long tasks in that run; this is not final production or physical Android certification. Re-run the prepared scene script and visually review the result before release.

## v2 final measurements (2026-12-12)

- The three.js code lives in the lazy `SilkRibbon` chunk. The `vendor-three` manual chunk was removed because shared helpers landed in it and forced a modulepreload; `index.html` now preloads only the React and motion vendors. Initial JS is 208.7 KB gzip excluding the 3D chunk.
- Scene check (headless Chrome, software WebGL renderer): 129 fps, p95 frame 6.2 ms, 163 fps under throttle, no long tasks, no console errors.
- Caveat: these are software-renderer numbers from one Windows host. Physical Android performance has not been measured and remains Partial. The ribbon looks slightly grey in the software renderer.
- `scene-check.mjs` writes its candidate to `out/v2/` and replaces the accepted `silk-scene-frame.*` assets only with `--accept`.
- With no WebGL or with reduced motion, the static frame is shown (covered by `motion-modes.mjs`).
