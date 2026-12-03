# Phase 1 â€” Scaffold

Set up the HyperCrypt project skeleton. This is a fresh repo; create real, runnable code from this
spec. Do not copy from any other repository.

## Requirements
- [x] Vite 8, React 19, TypeScript, Tailwind CSS 4, Vitest + fast-check, lz-string. Dependencies are
  already in `package.json`.
- [x] `vite.config.ts` uses `base: './'` so the build works from a GitHub Pages project path.
- [x] `index.html`: title "HyperCrypt â€” HyperCard, raised from the dead", a meta description, and OG
  tags pointing at `https://alvanai.github.io/hypercrypt-kiro/`.
- [x] `src/main.tsx` mounts `App`. `src/App.tsx` implements hash routing with routes `#/` (library),
  `#/play/<id>`, `#/edit/<id>`, `#/s/<compressed>`; unknown hash falls back to library. For this
  phase each route can render a placeholder.
- [x] `src/styles/base.css` defines a 1-bit design system: bone `#f4f1e8` and midnight `#0c0b0a` as
  CSS custom properties, a pixel display font, and a mono font.
- [x] `.kiro/` is committed and not gitignored.

## Acceptance
- [x] `npm install`, `npm run verify`, and `npm run build` pass.
- [x] The dev server shows a library placeholder at `#/`.
- [x] Commit with message "Phase 1: scaffold".
