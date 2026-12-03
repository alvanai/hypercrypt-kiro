# Phase 2 â€” Data layer

Implement the stack data model and persistence from this spec. Fresh repo; write the code.

## Requirements
- [x] `src/types.ts`: `Stack`, `Card`, `Part`, `PartType`, `PartStyle`, `CANVAS_WIDTH = 512`,
  `CANVAS_HEIGHT = 342`. `Part`: id, name, type, x/y/w/h, content, script, visible, style.
  `Card`: id, name, background, script, ordered parts. `Stack`: id, title, blurb, author,
  startCardId, ordered cards.
- [x] `src/lib/model.ts`: factories `createStack`, `createCard`, `createPart`, `cloneStack`, `uid`,
  `clamp`, part defaults. Pure functions.
- [x] `src/lib/validate.ts`: `normalizeStack(unknown)` returns `{ stack, error }`; validates shape,
  clamps geometry, ensures unique part names per card and a valid startCardId.
- [x] `src/lib/storage.ts`: localStorage persistence â€” load/save library, `saveStack`, `removeStack`,
  `downloadStack`, `importStack`, `restoreSamples`.
- [x] `src/lib/share.ts`: hash-route helpers and lz-string encode/decode for `#/s/<data>`.
- [x] `src/lib/backgrounds.ts`: nine 1-bit background patterns as CSS.
- [x] `src/lib/sprites.ts`: a pixel-art sprite registry.
- [x] `src/lib/sound.ts`: a small WebAudio blip helper.

## Acceptance
- [x] `npm run verify` passes.
- [x] Commit with message "Phase 2: data layer".
