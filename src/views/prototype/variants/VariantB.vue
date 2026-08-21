<!-- PROTOTYPE, wipe me — Variant B: Filmstrip workbench. -->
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

const currentIndex = computed(() => CHARACTER_SET.indexOf(currentCodePoint.value))
function step(delta: number) {
  currentCodePoint.value =
    CHARACTER_SET[(currentIndex.value + delta + CHARACTER_SET.length) % CHARACTER_SET.length]!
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
</script>

<template>
  <div class="layout">
    <header class="header">
      <strong>My Font</strong>
      <span class="badge">{{ GRID.width }}×{{ GRID.height }}</span>
      <span class="hint">Variant B — Filmstrip workbench</span>
    </header>

    <div class="filmstrip">
      <button class="nav-arrow" @click="step(-1)">←</button>
      <div class="strip-scroll">
        <button
          v-for="cp in CHARACTER_SET"
          :key="cp"
          class="glyph-tile"
          :class="{ active: cp === currentCodePoint }"
          @click="currentCodePoint = cp"
        >
          <PixelGrid
            :rows="glyphRows(glyphs, cp)"
            :width="GRID.width"
            :height="GRID.height"
            :cell-size="5"
          />
        </button>
      </div>
      <button class="nav-arrow" @click="step(1)">→</button>
      <span class="progress"
        >{{ String.fromCharCode(currentCodePoint) }} ({{ currentIndex + 1 }}/{{
          CHARACTER_SET.length
        }})</span
      >
    </div>

    <div class="workbench">
      <div class="pane">
        <h3>Canvas</h3>
        <PixelGrid
          :rows="currentRows"
          :width="GRID.width"
          :height="GRID.height"
          :cell-size="28"
          interactive
          @update:rows="updateCurrentRows"
        />
        <p class="caption">left-click paint, right-click erase, [ / ] to step glyphs</p>
      </div>
      <div class="pane">
        <h3>Preview</h3>
        <input v-model="previewText" class="preview-input" />
        <div class="preview-render">
          <PixelGrid
            v-for="(ch, i) in previewChars"
            :key="i"
            :rows="rowsFor(ch)"
            :width="GRID.width"
            :height="GRID.height"
            :cell-size="8"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.layout {
  display: flex;
  flex-direction: column;
  height: 100vh;
  min-width: 0;
  font-family: system-ui, sans-serif;
  background: #f5f5f5;
}
.header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background: #222;
  color: #fff;
}
.badge {
  background: #444;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
}
.hint {
  margin-left: auto;
  font-size: 12px;
  opacity: 0.7;
}
.filmstrip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: #fff;
  border-bottom: 1px solid #ddd;
}
.strip-scroll {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  flex: 1;
  min-width: 0;
  padding: 4px;
}
.glyph-tile {
  border: 1px solid transparent;
  background: none;
  padding: 2px;
  border-radius: 4px;
  cursor: pointer;
  flex-shrink: 0;
}
.glyph-tile:hover {
  background: #f0f0f0;
}
.glyph-tile.active {
  border-color: #ff5f2e;
  background: #fff1ec;
}
.nav-arrow {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid #ccc;
  background: #fff;
  cursor: pointer;
  font-size: 14px;
  flex-shrink: 0;
}
.progress {
  font-size: 12px;
  color: #666;
  flex-shrink: 0;
  min-width: 70px;
  text-align: right;
}
.workbench {
  display: flex;
  flex: 1;
  gap: 24px;
  padding: 24px;
  overflow: auto;
}
.pane {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pane h3 {
  margin: 0;
  font-size: 13px;
  color: #666;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.caption {
  font-size: 12px;
  color: #666;
}
.preview-input {
  width: 100%;
  max-width: 400px;
  padding: 6px 8px;
  border: 1px solid #ccc;
  border-radius: 4px;
}
.preview-render {
  display: flex;
  gap: 2px;
  flex-wrap: wrap;
}
</style>
