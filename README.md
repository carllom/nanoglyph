# NanoGlyph

A browser-based bitmap font editor. Design fixed-width, monochrome bitmap fonts (or single glyphs, for icons) and export them for use in microcontroller projects.

Domain terms (Font Project, Glyph, Grid, etc.) are defined in [CONTEXT.md](./CONTEXT.md). Mouse/keyboard interactions and shortcuts are documented in [USAGE.md](./USAGE.md). The current spec-in-progress is tracked on the [wayfinder map](https://github.com/carllom/nanoglyph/issues/1).

## Stack

- **Build**: Vite
- **Framework**: Vue 3 + TypeScript (`vue-tsc` for type-checking)
- **Routing**: Vue Router
- **State**: Pinia (installed and wired; no persistence plugin by default — see below)
- **Icons**: [@lucide/vue](https://lucide.dev/)
- **Unit tests**: Vitest + `@vue/test-utils` + `happy-dom`
- **E2E tests**: Playwright
- **Linting/formatting**: ESLint (flat config, Vue + TypeScript rules) + Prettier
- **CI/CD**: GitHub Actions — `ci.yml` gates every PR (lint, type-check, unit, e2e); `deploy.yml` builds and deploys to GitHub Pages on push to `main`

Scaffolded from [carllom/vue-ts-template](https://github.com/carllom/vue-ts-template), the reusable base for this stack.

## Opt-in: persisting Pinia state

Pinia is wired up, but no persistence plugin is installed by default. To add it:

```sh
npm install pinia-plugin-persistedstate
```

```ts
// main.ts
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'

const pinia = createPinia()
pinia.use(piniaPluginPersistedstate)
```

## Scripts

```sh
npm run dev          # dev server
npm run build        # type-check + production build
npm run preview      # preview the production build locally

npm run test:unit    # Vitest
npm run test:e2e     # Playwright (install browsers first: npx playwright install)

npm run lint         # ESLint (--fix)
npm run format       # Prettier (--write, src/)
npm run type-check   # vue-tsc --build
```

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).
