# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```sh
npm run dev                                            # dev server
npm run build                                           # type-check + production build
npm run type-check                                      # vue-tsc --build

npx vitest run                                          # unit tests, once
npx vitest run src/lib/__tests__/projectFile.spec.ts    # a single unit test file
npx playwright test --project=chromium                  # e2e, once (CI only runs chromium)
npx playwright test e2e/foo.spec.ts --project=chromium  # a single e2e test file

npm run lint                                             # ESLint --fix
npm run format                                           # Prettier --write, src/ only (not e2e/)
```

CI (`ci.yml`) runs lint, type-check, unit tests, then builds and runs e2e against that build, gating every PR against `main`.

## Domain language

Read [CONTEXT.md](./CONTEXT.md) before naming anything — it's the canonical glossary (Font Project, Character Set, Grid, Glyph, Glyph Set, Pixel, Project File, Autosave, ...) and states which terms are deliberately _not_ modeled yet (Export, Icon). Match its vocabulary in code, tests, and commit messages rather than inventing synonyms.

## Architecture: layering

Code is layered strictly bottom-up; each layer only knows about the one below it:

1. **`src/lib/`** — pure functions, no Vue/Pinia/DOM dependency. `bitmap.ts`, `gridSize.ts`, `characterSet.ts`, `textPreview.ts`, `projectFile.ts`. Fully unit-testable with plain data in, plain data out. `projectFile.ts` in particular defines `ProjectState` (the in-memory shape) deliberately decoupled from the Pinia store, so this module has no store dependency.
2. **`src/stores/fontProject.ts`** — the single Pinia store driving the whole app. `loadState()` is the shared entry point behind both `createProject` (fresh blank project) and `restoreProject` (from autosave or an imported Project File) — extend that function, not its two callers, when the load path needs to change. `projectState` is the store's one canonical `{ name, grid, characterSet, glyphSet } -> ProjectState` getter; every consumer that needs to encode the current project (autosave, export) reads it rather than re-assembling the same object inline. Undo/redo is a single global stack of pixel-level `HistoryEntry` objects (before/after value per row), not per-Glyph.
3. **`src/persistence/`** — bridges `lib` (encoding) and the browser (IndexedDB, file downloads/uploads). `db.ts` is a generic single-key-value IndexedDB wrapper with no Project File knowledge; `autosave.ts` and `projectFileTransfer.ts` both sit on top of it/the `lib` codecs but serve different triggers (auto, on every store change, vs. explicit user action). `useAutosave.ts`'s `watchEffect` deliberately calls `encodeProjectFile` directly in its own body (not inside the debounced `setTimeout` callback) so a pixel edit anywhere in the Glyph Set re-triggers the effect — Vue's reactivity tracks the deep per-glyph-array reads that happen during encoding, not just the outer `glyphSet` ref. That still holds reading through `fontProject.projectState` (a computed): the computed's own effect only wraps its own `glyphSet.value` read, and the deep reads happen afterward, back under the watchEffect. Covered by `useAutosave.spec.ts`.
4. **`src/components/` + `src/views/`** — Vue UI, reads/writes the store directly via `useFontProjectStore()`.

When adding a feature, place logic at the lowest layer that doesn't need Vue reactivity — e.g. validation and encode/decode belong in `lib`, not in a component.

## Project File schema versioning

`src/lib/projectFile.ts` owns the on-disk/IndexedDB shape (`ProjectFileV1`, `SCHEMA_VERSION`). Decoding runs every input through `runMigrationChain`, which walks a `MIGRATIONS` table keyed by _source_ version (`MIGRATIONS[1]` upgrades a v1 record to v2, etc.) up to `SCHEMA_VERSION`, then validates the result. A `schemaVersion` newer than `SCHEMA_VERSION` is rejected outright with an explicit error rather than attempting a partial read. When bumping `SCHEMA_VERSION`, add the new migration function to `MIGRATIONS` keyed by the version it upgrades _from_ — the chain-walking logic itself doesn't change.

Decode-ish functions across the codebase return `projectFile.ts`'s `Result<T>` (`{ ok: true; value: T } | { ok: false; error: string }`) rather than throwing, since malformed/foreign input (autosave corruption, an imported file, a future-versioned file) is an expected case for every caller, not a bug. `DecodeResult` and `MigrationChainResult` are both instances of it — reuse it instead of hand-rolling a fourth near-identical union for a new fallible step.

## Testing conventions

- Unit tests run under `happy-dom`; component tests `setActivePinia(createPinia())` in `beforeEach` rather than relying on a global store instance.
- Interactive elements expose `data-testid` attributes for test targeting (not classes/text, which are presentation).
- `window.confirm` isn't implemented by `happy-dom` — it must be assigned directly (`window.confirm = vi.fn()...`) rather than `vi.spyOn`'d, and unset again in `afterEach` so it doesn't leak into other tests in the file.
- Playwright e2e specs live in `e2e/`, outside `src/`, and are excluded from the Vitest run.
