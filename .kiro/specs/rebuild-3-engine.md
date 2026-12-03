# Phase 3 — HyperTalk engine

Implement the scripting engine from this spec. Fresh repo; write the code.

## Requirements
- `src/lib/script/`: a tokenizer, a parser, and an interpreter for the HyperTalk-style language in
  `.kiro/steering/script-language.md`.
- Handlers `on click` / `on openCard`; statements `go to card`, `go next/prev/first/last`,
  `put ... into field/var`, `add`/`subtract`, `show`/`hide part`, `answer`, `play`,
  `if/else/end if`; expressions with literals, identifiers, `&`, arithmetic, comparisons, boolean
  logic, parentheses.
- The interpreter takes (program, card, session, services) and returns effects. Script errors
  surface as values with line numbers, never thrown into the UI.
- `src/lib/script/script.test.ts`: Vitest + fast-check tests covering tokenizing, parsing, and
  interpreting.

## Acceptance
- `npm run verify` passes.
- Commit with message "Phase 3: engine".
