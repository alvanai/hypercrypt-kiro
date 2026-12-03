---
inclusion: fileMatch
include: ["src/lib/script/**", "src/components/ScriptEditor.tsx"]
---

# HyperTalk language

Handlers: `on click`, `on openCard`. Stored lowercase. A card script and each part script are
independent.

Statements: `go to card "name"`, `go to card var "name"`, `go next|prev|first|last`,
`put <expr> into field "name"`, `put <expr> into var "name"`, `add <expr> to var "name"`,
`subtract <expr> from var "name"`, `show part "name"`, `hide part "name"`, `answer "..."`,
`play "sound"`, `if <cond> then ... else ... end if`.

Expressions: string literals, numbers, booleans (`true`/`false`), identifiers (`field "name"`,
`var "name"`, `the name`, `it`), `&` concatenation, `+ - * / mod`, parentheses, comparisons
(`is`, `is not`, `<`, `>`, `<=`, `>=`), boolean `and`/`or`/`not`.

The interpreter is pure: it takes (program, card, session, services) and returns effects. Errors
surface as values with line numbers, never thrown into the UI.
