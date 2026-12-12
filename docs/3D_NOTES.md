# Silk & Signal visual notes

The user requested premium parallax with transparent sculptural imagery. The built-in imagegen tool generated `frontend/public/images/silk-sculpture.png` with a true alpha channel. This is the editorial art plate, also used on the authentication and About pages. The live scene is implemented separately and its measured results will be recorded below.

## Generated asset prompt

Premium transparent PNG parallax sculpture: one flowing ivory silk ribbon twisting into an open S; satin folds, pearlescent lavender highlights, a translucent mint pearl at the lower right, and a restrained stream of tiny indigo spherical particles from the upper left. Luxury studio lighting, self-shadowing, tactile texture, full centred object, generous frame, transparent alpha, no floor, backdrop, text, cards or interface. Palette: ivory, #4338CA, #10A37F. Built-in imagegen mode, generated 2026-12-12. Original retained in the Codex generated-images library; project copy is self-contained.

## Parallax and motion

GSAP ScrollTrigger scrubs translate/rotate on the artwork, sample brief and offset cards. Each scope reverts on unmount. Lenis uses lerp 0.1 and the GSAP ticker. Section auras pause outside the viewport. Reduced motion disables scroll parallax and drifting auras. Entrance patterns alternate mask, horizontal slide, scale and rise.

## Measurements

Pending final production build and browser performance checks. Do not infer device FPS from synthetic rendering.
