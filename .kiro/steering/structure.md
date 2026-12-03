---
inclusion: always
---

# HyperCrypt structure

```
src/
  main.tsx
  App.tsx
  types.ts
  components/
    Library.tsx
    Player.tsx
    Editor.tsx
    CardScreen.tsx
    ScriptEditor.tsx
    HelpOverlay.tsx
    Toast.tsx
    dialogs.tsx
  data/samples.ts
  hooks/useScale.ts
  lib/
    model.ts
    validate.ts
    storage.ts
    share.ts
    backgrounds.ts
    sprites.ts
    sound.ts
    health.ts
    script/
      index.ts
      lexer.ts
      parser.ts
      interpreter.ts
      script.test.ts
  styles/
    base.css
    library.css
    screen.css
    player.css
    dialogs.css
    editor.css
    responsive.css
```

Data flow: `storage.ts` loads/seeds stacks; the Library lists them; the Editor mutates a clone and
autosaves; the Player runs a session through the interpreter; `share.ts` encodes a stack into the
URL. `health.ts` checks a stack. Keep changes in the module that owns the concern.
