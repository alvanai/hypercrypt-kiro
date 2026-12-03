# Phase 6 — Stack health

Implement the stack health feature from this spec. Fresh repo; write the code.

## Requirements
- [x] `src/lib/health.ts`: `checkStack(stack)` returns `{ issues, errors, warnings, checkedAt }`.
  Issues cover structural errors, per-card/part script parse errors with line numbers, unresolved
  `go to card` targets (literal, case-insensitive, or by id), and warnings (empty blurb, card with
  no parts, duplicate card name, visible button with empty script).
- [x] `src/lib/health.test.ts` and `src/data/samples.test.ts`.
- [x] `package.json` script `validate:stacks`.
- [x] A HEALTH section in the editor STACK inspector with a summary, empty state, and a clickable issue
  list that focuses the right card/part.

## Acceptance
- [x] `npm run verify` and `npm run validate:stacks` pass.
- [x] Commit with message "Phase 6: stack health".
