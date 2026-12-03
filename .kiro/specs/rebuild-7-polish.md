# Phase 7 — Library polish

Finish the library so it matches the app's visual quality. Fresh repo; improve what exists.

## Requirements
- [x] `src/components/Library.tsx`: a real library, not a placeholder. Each stack is a card showing a
  512x342 preview (rendered via `CardScreen`), the title, card count, blurb, and author, with PLAY
  and EDIT buttons. The featured stack is larger. Include NEW, IMPORT, and RESTORE SAMPLES actions
  and the page header with the "DEAD TECH. LIVING STORIES." tagline.
- [x] `src/styles/library.css`: the bone-on-midnight library look, responsive, no overflow at 390px.
- [x] Wire PLAY to `#/play/<id>` and EDIT to `#/edit/<id>`.

## Acceptance
- [x] `npm run verify` and `npm run build` pass.
- [x] The library renders card previews and PLAY/EDIT buttons at 1440px and 390px with no horizontal
  overflow and no console errors.
- [x] Commit with message "Phase 7: library polish".
