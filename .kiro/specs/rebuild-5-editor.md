# Phase 5 — Editor

Implement the editor from this spec. Fresh repo; write the code.

## Requirements
- `src/components/Editor.tsx`: canvas with drag/resize/lock/duplicate/delete for parts; card
  add/duplicate/delete/reorder; start-card selection; part inspector (name, content, geometry,
  font, size, alignment, bold, invert, border); card and stack inspectors; script editing with
  syntax help; undo/redo with bounded history; 500ms autosave; playtest; export JSON; share link.
- `src/styles/editor.css`: the 1-bit editor look.

## Acceptance
- `npm run verify` passes; `npm run build` passes.
- You can edit a stack and playtest it.
- Commit with message "Phase 5: editor".
