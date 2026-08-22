<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import PixelGrid from '@/components/PixelGrid.vue'
import { hexLabel } from '@/lib/characterSet'
import { useFontProjectStore } from '@/stores/fontProject'

const fontProject = useFontProjectStore()

// Input types with native text-cursor/selection semantics -- the ones a
// browser lets you move a cursor through and Ctrl+Z inside. Deliberately
// excludes e.g. "file": the hidden file input behind "Import Project File"
// (ProjectFileControls.vue) can hold focus (clicking it to open the native
// picker does, whether a file is chosen or the dialog is cancelled), and it
// has no text-editing behavior of its own to protect.
const TEXT_ENTRY_INPUT_TYPES = new Set([
  'text',
  'search',
  'url',
  'tel',
  'password',
  'email',
  'number',
])

// Whether `target` is a native text-editing surface (a text input,
// textarea, or contenteditable element) that owns its own keyboard
// behavior -- cursor movement, native undo, etc. -- which the shortcuts
// below must not override. DOM-typed (not in src/lib: that layer is
// deliberately DOM-free, see CLAUDE.md), and only used here.
function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target instanceof HTMLTextAreaElement || target.isContentEditable) return true
  return target instanceof HTMLInputElement && TEXT_ENTRY_INPUT_TYPES.has(target.type)
}

// (ctrlKey || metaKey), excluding AltGr chords: several European keyboard
// layouts report those as ctrlKey+altKey together, so without the altKey
// check, typing an AltGr'd character outside a text field could be misread
// as an undo/redo shortcut.
function hasUndoRedoModifier(event: KeyboardEvent): boolean {
  return (event.ctrlKey || event.metaKey) && !event.altKey
}

function isUndoShortcut(event: KeyboardEvent): boolean {
  return hasUndoRedoModifier(event) && !event.shiftKey && event.key.toLowerCase() === 'z'
}

function isRedoShortcut(event: KeyboardEvent): boolean {
  if (!hasUndoRedoModifier(event)) return false
  const key = event.key.toLowerCase()
  return (event.shiftKey && key === 'z') || (!event.shiftKey && key === 'y')
}

// None of these shortcuts should fire while a text field (project name,
// preview text, ...) has focus: the arrow keys are that field's own cursor
// movement, and Ctrl+Z/Ctrl+Y are the browser's native text-undo/redo --
// both would otherwise be clobbered by the Font Project's own bindings.
function onKeydown(event: KeyboardEvent): void {
  if (isEditableTarget(event.target)) return

  if (event.key === 'ArrowRight') {
    event.preventDefault()
    fontProject.nextGlyph()
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    fontProject.prevGlyph()
  } else if (isUndoShortcut(event)) {
    event.preventDefault()
    fontProject.undo()
  } else if (isRedoShortcut(event)) {
    event.preventDefault()
    fontProject.redo()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="glyph-canvas">
    <div class="glyph-canvas__nav">
      <button type="button" aria-label="Previous glyph" @click="fontProject.prevGlyph()">‹</button>
      <span class="glyph-canvas__label" data-testid="current-glyph-label">
        {{ String.fromCharCode(fontProject.currentCharCode) }}
        {{ hexLabel(fontProject.currentCharCode) }}
      </span>
      <button type="button" aria-label="Next glyph" @click="fontProject.nextGlyph()">›</button>
      <div class="glyph-canvas__history">
        <button
          type="button"
          aria-label="Undo"
          data-testid="undo-button"
          :disabled="!fontProject.canUndo"
          @click="fontProject.undo()"
        >
          ↺
        </button>
        <button
          type="button"
          aria-label="Redo"
          data-testid="redo-button"
          :disabled="!fontProject.canRedo"
          @click="fontProject.redo()"
        >
          ↻
        </button>
      </div>
    </div>
    <PixelGrid
      :grid="fontProject.grid"
      :bitmap="fontProject.glyph"
      interactive
      @paint="fontProject.paintPixel"
      @erase="fontProject.erasePixel"
      @stroke-start="fontProject.beginStroke"
      @stroke-end="fontProject.endStroke"
    />
  </div>
</template>

<style scoped>
.glyph-canvas__nav {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.glyph-canvas__nav button {
  border-radius: 50%;
  width: 32px;
  height: 32px;
  padding: 0;
}

.glyph-canvas__label {
  font-family: monospace;
  color: var(--text-primary);
  white-space: pre;
}

.glyph-canvas__history {
  display: flex;
  gap: 4px;
  margin-left: auto;
}

.glyph-canvas__history button:disabled {
  opacity: 0.4;
  cursor: default;
}
</style>
