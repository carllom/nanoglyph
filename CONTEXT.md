# NanoGlyph domain glossary

## Font Project
The top-level saved unit of work: one fixed-width bitmap font in progress, identified by its Character Set, Grid dimensions, and Glyph Set. Persisted as a Project File and auto-saved. Canonical entity name — bare "font" is used only loosely in prose/UI copy, never as the technical term.

## Character Set
The fixed range of code points a Font Project covers. MVP: printable ASCII (32–126), fixed at project creation, not user-configurable.

## Grid
The pixel dimensions (width × height) shared by every Glyph in a Font Project. Chosen once at project creation and locked for that project's lifetime (fixed-width font).

## Glyph
One Character's bitmap: a Grid-sized array of Pixels. One Glyph exists per code point in the Character Set.

## Glyph Set
The complete collection of Glyphs belonging to a Font Project (95 for the MVP ASCII range) — the bitmap data, as distinct from the Character Set (which code points exist).

## Pixel
A single monochrome cell within a Glyph's Grid: either set (ink) or unset (background). 1 bit per Pixel — no greyscale/alpha.

## Canvas
The editing surface for the Glyph currently being worked on: where paint/erase and undo/redo act. A UI concept, not persisted data in its own right.

## Stroke
One mouse-down-to-mouse-up (or single-click) paint/erase gesture on the Canvas: the atomic unit of undo/redo, however many Pixels it touches.

## Preview
The surface that composes multiple Glyphs into rendered sample text, reflecting edits live, so spacing/composition can be judged during editing.

## Project File
The JSON serialization of a Font Project, used for explicit export/import (backup, transfer between machines). Distinct from Autosave and from Export.

## Autosave
The IndexedDB-backed persistence of the current Font Project's state, happening automatically rather than on explicit user action.

## Export (post-MVP, deferred)
The generated C header artifact for microcontroller use, derived from a Font Project's Glyph Set. Format is a generic byte-array (not tied to a specific embedded-graphics library) — deferred entirely past MVP. Explicitly distinct from Project File and Autosave, which persist the *editable* project, not a target-format artifact.

## Icon (not a distinct entity in MVP)
Standalone icon/bitmap editing is out of scope as a separate mode for v1. Conceptually, a Font Project with a Character Set of one code point already covers the icon case — no dedicated Icon entity exists in the model.
