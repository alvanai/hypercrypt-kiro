# Phase 2 — Data layer

Implement the stack data model and persistence from this spec. Fresh repo; write the code.

## Requirements
- `src/types.ts`: `Stack`, `Card`, `Part`, `PartType`, `PartStyle`, `CANVAS_WIDTH = 512`,
  `CANVAS_HEIGHT = 342`. `Part`: id, name, type, x/y/w/h, content, script, visible, style.
  `Card`: id, name, background, script, ordered parts. `Stack`: id, title, blurb, author,
  startCardId, ordered cards.
- `src/lib/model.ts`: factories `createStack`, `createCard`, `createPart`, `cloneStack`, `uid`,
  `clamp`, part defaults. Pure functions.
- `src/lib/validate.ts`: `normalizeStack(unknown)` returns `{ stack, error }`; validates shape,
  clamps geometry, ensures unique part names per card and a valid startCardId.
- `src/lib/storage.ts`: localStorage persistence — load/save library, `saveStack`, `removeStack`,
  `downloadStack`, `importStack`, `restoreSamples`.
- `src/lib/share.ts`: hash-route helpers and lz-string encode/decode for `#/s/<data>`.
- `src/lib/backgrounds.ts`: nine 1-bit background patterns as CSS.
- `src/lib/sprites.ts`: a pixel-art sprite registry.
- `src/lib/sound.ts`: a small WebAudio blip helper.

## Acceptance
- `npm run verify` passes.
- Commit with message "Phase 2: data layer".
