<!-- PROTOTYPE, wipe me — the layout locked in issue #8, colors replaced with
     CSS custom properties so issue #9's ColorThemePrototype.vue can swap
     palettes without touching structure. -->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import PixelGrid from '@/components/prototype/PixelGrid.vue'
import {
  CHARACTER_SET,
  DEFAULT_CODE_POINT,
  DEFAULT_PREVIEW_TEXT,
  GRID,
  createFakeGlyphs,
  glyphRows,
} from '../fakeGlyphData'

const glyphs = reactive(createFakeGlyphs())
const currentCodePoint = ref(DEFAULT_CODE_POINT)
const previewText = ref(DEFAULT_PREVIEW_TEXT)

const currentRows = computed(() => glyphRows(glyphs, currentCodePoint.value))
function updateCurrentRows(next: number[]) {
  glyphs[currentCodePoint.value] = next
}

function step(delta: number) {
  const idx = CHARACTER_SET.indexOf(currentCodePoint.value)
  currentCodePoint.value =
    CHARACTER_SET[(idx + delta + CHARACTER_SET.length) % CHARACTER_SET.length]!
}

function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null
  if (t && ['INPUT', 'TEXTAREA'].includes(t.tagName)) return
  if (e.key === '[') step(-1)
  if (e.key === ']') step(1)
}
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))

const previewChars = computed(() => previewText.value.split(''))
function rowsFor(char: string) {
  return glyphRows(glyphs, char.charCodeAt(0))
}

function hex(cp: number) {
  return '0x' + cp.toString(16).toUpperCase().padStart(2, '0')
}

const previewSpacing = ref(1)

const previewScales = [
  { label: '1×', cellSize: 1 },
  { label: '2×', cellSize: 2 },
  { label: '3×', cellSize: 3 },
  { label: '4×', cellSize: 4 },
]
</script>

<template>
  <div class="layout">
    <header class="header">
      <strong>My Font</strong>
      <span class="badge">{{ GRID.width }}×{{ GRID.height }}</span>
    </header>

    <aside class="sidebar">
      <button
        v-for="cp in CHARACTER_SET"
        :key="cp"
        class="glyph-tile"
        :class="{ active: cp === currentCodePoint }"
        @click="currentCodePoint = cp"
      >
        <span class="glyph-label">
          <span class="char">{{ String.fromCharCode(cp) }}</span>
          <span class="hex">{{ hex(cp) }}</span>
        </span>
        <PixelGrid
          :rows="glyphRows(glyphs, cp)"
          :width="GRID.width"
          :height="GRID.height"
          :cell-size="4"
          :gridlines="false"
          border-color="var(--tile-line)"
        />
      </button>
    </aside>

    <main class="canvas-area">
      <button class="nav-arrow" @click="step(-1)">←</button>
      <div class="canvas-wrap">
        <PixelGrid
          :rows="currentRows"
          :width="GRID.width"
          :height="GRID.height"
          :cell-size="32"
          interactive
          border-color="var(--canvas-line)"
          @update:rows="updateCurrentRows"
        />
        <p class="caption">
          Editing '{{ String.fromCharCode(currentCodePoint) }}' — left-click paint, right-click
          erase, [ / ] to step glyphs
        </p>
      </div>
      <button class="nav-arrow" @click="step(1)">→</button>
    </main>

    <section class="preview-area">
      <div class="preview-controls">
        <div class="control">
          <label class="preview-label">Preview text</label>
          <input v-model="previewText" class="preview-input" />
        </div>
        <div class="control">
          <label class="preview-label">Spacing (px)</label>
          <input v-model.number="previewSpacing" type="number" min="0" class="spacing-input" />
        </div>
      </div>
      <div class="preview-scales">
        <div v-for="scale in previewScales" :key="scale.label" class="preview-row">
          <span class="scale-label">{{ scale.label }}</span>
          <div class="preview-render" :style="{ gap: `${scale.cellSize * previewSpacing}px` }">
            <PixelGrid
              v-for="(ch, i) in previewChars"
              :key="i"
              :rows="rowsFor(ch)"
              :width="GRID.width"
              :height="GRID.height"
              :cell-size="scale.cellSize"
              :gridlines="false"
              :border="false"
            />
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 300px 1fr;
  grid-template-rows: auto 1fr auto;
  grid-template-areas:
    'header header'
    'sidebar canvas'
    'sidebar preview';
  height: 100vh;
  min-width: 0;
  font-family: system-ui, sans-serif;
  background: var(--bg-app);
}
.header {
  grid-area: header;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background: var(--bg-header);
  color: var(--text-header);
}
.badge {
  background: var(--bg-chip);
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
}
.sidebar {
  grid-area: sidebar;
  overflow-y: auto;
  border-right: 1px solid var(--border-panel);
  background: var(--bg-panel);
  padding: 8px;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  align-content: start;
}
.glyph-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  border: 1px solid transparent;
  background: none;
  padding: 6px 4px;
  border-radius: 4px;
  cursor: pointer;
  text-align: center;
}
.glyph-tile:hover {
  background: var(--accent-bg);
}
.glyph-tile.active {
  border-color: var(--accent);
  background: var(--accent-bg);
}
.glyph-label {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.2;
}
.char {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}
.hex {
  font-size: 9px;
  color: var(--text-muted);
}
.canvas-area {
  grid-area: canvas;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
  padding: 24px;
}
.canvas-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.caption {
  font-size: 12px;
  color: var(--text-muted);
}
.nav-arrow {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid var(--border-panel);
  background: var(--bg-panel);
  color: var(--text-primary);
  cursor: pointer;
  font-size: 16px;
}
.preview-area {
  grid-area: preview;
  padding: 12px 16px;
  border-top: 1px solid var(--border-panel);
  background: var(--bg-panel);
}
.preview-controls {
  display: flex;
  align-items: flex-end;
  gap: 16px;
  margin-bottom: 8px;
}
.control {
  display: flex;
  flex-direction: column;
}
.preview-label {
  font-size: 12px;
  color: var(--text-muted);
  display: block;
  margin-bottom: 4px;
}
.preview-input {
  width: 100%;
  max-width: 400px;
  padding: 6px 8px;
  border: 1px solid var(--border-panel);
  border-radius: 4px;
  background: var(--bg-app);
  color: var(--text-primary);
}
.spacing-input {
  width: 70px;
  padding: 6px 8px;
  border: 1px solid var(--border-panel);
  border-radius: 4px;
  background: var(--bg-app);
  color: var(--text-primary);
}
.preview-scales {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.preview-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.scale-label {
  font-size: 11px;
  color: var(--text-muted);
  width: 20px;
  flex-shrink: 0;
}
.preview-render {
  display: flex;
  overflow-x: auto;
}
</style>
