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

| Shortcut                                                 | Action                           |
| -------------------------------------------------------- | -------------------------------- |
| `←` / `→`                                                | Select the previous / next Glyph |
| `Ctrl+Z` (`Cmd+Z` on macOS)                              | Undo the last Pixel edit         |
| `Ctrl+Shift+Z`/`Ctrl+Y` (`Cmd+Shift+Z`/`Cmd+Y` on macOS) | Redo                             |

These are active anywhere in the Editor while it's open, but never while a text field (e.g. the Preview text input) has focus — the arrow keys move the text cursor there instead, and Ctrl+Z/Ctrl+Y fall through to the browser's native text-undo, exactly as you'd expect. Undo/Redo are also available as buttons next to the Glyph navigation, disabled (and out of keyboard focus) whenever there's nothing to undo/redo.

## Everything else: keyboard-accessible, no dedicated shortcuts

Every other control — forms, buttons, the project list, the Glyph Set sidebar, file import/export — is a standard focusable element, reachable with `Tab` / `Shift+Tab` and activated with `Enter` or `Space`. There's nothing to memorize beyond normal browser keyboard navigation:

- **Project list**: switch between saved Font Projects, start a new one, cancel, continue editing, export/import a Project File.
- **Project creation form**: name the project, pick (or Tab past) a Grid size preset, or switch to the custom width/height inputs.
- **Editor header**: back to the project list, export/import a Project File.
- **Glyph Set sidebar**: one button per character in the Character Set — select any Glyph to edit.
- **Preview panel**: edit the preview text and glyph spacing.
