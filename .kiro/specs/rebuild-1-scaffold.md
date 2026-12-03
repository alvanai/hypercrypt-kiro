# Phase 1 — Scaffold

Set up the HyperCrypt project skeleton. This is a fresh repo; create real, runnable code from this
spec. Do not copy from any other repository.

## Requirements
- Vite 8, React 19, TypeScript, Tailwind CSS 4, Vitest + fast-check, lz-string. Dependencies are
  already in `package.json`.
- `vite.config.ts` uses `base: './'` so the build works from a GitHub Pages project path.
- `index.html`: title "HyperCrypt — HyperCard, raised from the dead", a meta description, and OG
  tags pointing at `https://alvanai.github.io/hypercrypt-kiro/`.
- `src/main.tsx` mounts `App`. `src/App.tsx` implements hash routing with routes `#/` (library),
  `#/play/<id>`, `#/edit/<id>`, `#/s/<compressed>`; unknown hash falls back to library. For this
  phase each route can render a placeholder.
- `src/styles/base.css` defines a 1-bit design system: bone `#f4f1e8` and midnight `#0c0b0a` as
  CSS custom properties, a pixel display font, and a mono font.
- `.kiro/` is committed and not gitignored.

## Acceptance
- `npm install`, `npm run verify`, and `npm run build` pass.
- The dev server shows a library placeholder at `#/`.
- Commit with message "Phase 1: scaffold".
