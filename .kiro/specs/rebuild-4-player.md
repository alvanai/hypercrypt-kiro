# Phase 4 â€” Player

Implement the player and two sample stacks from this spec. Fresh repo; write the code.

## Requirements
- [x] `src/components/Player.tsx`: renders the current card, runs `openCard` and `on click` handlers,
  manages fields/variables/visibility/history, and shows script errors. Back/next/first/last,
  reset, sound, share. No horizontal overflow at 390px.
- [x] `src/components/CardScreen.tsx`: renders a card's background and parts (buttons, fields, text,
  rectangles, pixel art) at 512x342 with the bone/midnight palette.
- [x] `src/data/samples.ts`: two stacks. "The Hollow House" (seven-card puzzle: candle, password
  HOLLOW, two endings) and "The Locked Door" (two-card tutorial; password RAVEN).
- [x] `src/styles/screen.css` and `src/styles/player.css`: the 1-bit player look.

## Acceptance
- [x] `npm run verify` passes; `npm run build` passes.
- [x] The Hollow House plays start to finish.
- [x] Commit with message "Phase 4: player".
