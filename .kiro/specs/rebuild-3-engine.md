# Phase 3 â€” HyperTalk engine

Implement the scripting engine from this spec. Fresh repo; write the code.

## Requirements
- [x] `src/lib/script/`: a tokenizer, a parser, and an interpreter for the HyperTalk-style language in
  `.kiro/steering/script-language.md`.
- [x] Handlers `on click` / `on openCard`; statements `go to card`, `go next/prev/first/last`,
  `put ... into field/var`, `add`/`subtract`, `show`/`hide part`, `answer`, `play`,
  `if/else/end if`; expressions with literals, identifiers, `&`, arithmetic, comparisons, boolean
  logic, parentheses.
- [x] The interpreter takes (program, card, session, services) and returns effects. Script errors
  surface as values with line numbers, never thrown into the UI.
- [x] `src/lib/script/script.test.ts`: Vitest + fast-check tests covering tokenizing, parsing, and
  interpreting.

## Acceptance
- [x] `npm run verify` passes.
- [x] Commit with message "Phase 3: engine".
