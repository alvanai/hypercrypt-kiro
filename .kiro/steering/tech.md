---
inclusion: always
---

# HyperCrypt tech

- React 19, Vite 8, TypeScript, Tailwind CSS 4, Vitest + fast-check, lz-string, GitHub Pages.
- Fully client-side. No backend, no accounts, no runtime network calls.
- Commands: `npm run dev`, `npm run build` (tsc -b && vite build), `npm run verify` (tsc -b &&
  vitest run), `npm run lint`, `npm run validate:stacks`, `npm run deploy` (gh-pages -d dist).
- Hash routing so it works on GitHub Pages with no server rewrites. `vite.config.ts` uses
  `base: './'`.
- Keep the canvas at 512x342 and the palette two-color (bone `#f4f1e8`, midnight `#0c0b0a`).
