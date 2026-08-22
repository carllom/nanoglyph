# Using NanoGlyph

A quick reference for interacting with the editor: mouse behavior on the Canvas, and every keyboard shortcut and keyboard-accessible control elsewhere in the app.

## Canvas (mouse only)

Painting a Glyph's Pixels is a mouse-only interaction — the Canvas is not keyboard-operable.

| Action                        | Input                          |
| ------------------------------ | ------------------------------ |
| Paint a Pixel                  | Left click                     |
| Paint a stroke of Pixels       | Left click + drag              |
| Erase a Pixel                  | Right click                    |
| Erase a stroke of Pixels       | Right click + drag             |

## Keyboard shortcuts

| Shortcut      | Action                          |
| ------------- | -------------------------------- |
| `←` / `→`     | Select the previous / next Glyph |

`←`/`→` are active anywhere in the Editor while it's open — including while a text field (e.g. the Preview text input) has focus, so typing text there and using the arrow keys to move the cursor will also step through Glyphs. Click into the field first if you need the cursor to move instead.

## Everything else: keyboard-accessible, no dedicated shortcuts

Every other control — forms, buttons, the project list, the Glyph Set sidebar, file import/export — is a standard focusable element, reachable with `Tab` / `Shift+Tab` and activated with `Enter` or `Space`. There's nothing to memorize beyond normal browser keyboard navigation:

- **Project list**: switch between saved Font Projects, start a new one, cancel, continue editing, export/import a Project File.
- **Project creation form**: name the project, pick (or Tab past) a Grid size preset, or switch to the custom width/height inputs.
- **Editor header**: back to the project list, export/import a Project File.
- **Glyph Set sidebar**: one button per character in the Character Set — select any Glyph to edit.
- **Preview panel**: edit the preview text and glyph spacing.

## Not yet available

Undo/redo exists in the underlying editing model (every Pixel edit is recorded) but isn't yet wired to any button or shortcut in the UI — there's currently no way to undo a Pixel edit from the interface.
