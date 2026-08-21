<!-- PROTOTYPE, wipe me — Variant C: Focused canvas + collapsible drawers. -->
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
const glyphsOpen = ref(false)
const previewOpen = ref(false)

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

function selectGlyphAndClose(cp: number) {
  currentCodePoint.value = cp
  glyphsOpen.value = false
}
</script>

<template>
  <div class="layout">
    <div class="topbar">
      <button class="nav-arrow" @click="step(-1)">←</button>
      <span class="char-label">{{ String.fromCharCode(currentCodePoint) }}</span>
      <button class="nav-arrow" @click="step(1)">→</button>
      <span class="hint">Variant C — Focused canvas + drawers</span>
    </div>

    <main class="canvas-area">
      <PixelGrid
        :rows="currentRows"
        :width="GRID.width"
        :height="GRID.height"
        :cell-size="40"
        interactive
        @update:rows="updateCurrentRows"
      />
      <p class="caption">left-click paint, right-click erase, [ / ] to step glyphs</p>
    </main>

    <button class="tab tab-left" @click="glyphsOpen = !glyphsOpen">Glyphs ▸</button>
    <button class="tab tab-bottom" @click="previewOpen = !previewOpen">Preview ▾</button>

    <Transition name="slide-left">
      <div v-if="glyphsOpen" class="drawer drawer-left">
        <div class="drawer-header">
          <strong>Glyphs</strong>
          <button @click="glyphsOpen = false">✕</button>
        </div>
        <div class="glyph-grid">
          <button
            v-for="cp in CHARACTER_SET"
            :key="cp"
            class="glyph-tile"
            :class="{ active: cp === currentCodePoint }"
            @click="selectGlyphAndClose(cp)"
          >
            <PixelGrid
              :rows="glyphRows(glyphs, cp)"
              :width="GRID.width"
              :height="GRID.height"
              :cell-size="4"
            />
          </button>
        </div>
      </div>
    </Transition>

    <Transition name="slide-up">
      <div v-if="previewOpen" class="drawer drawer-bottom">
        <div class="drawer-header">
          <strong>Preview</strong>
          <button @click="previewOpen = false">✕</button>
        </div>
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
    </Transition>
  </div>
</template>

<style scoped>
.layout {
  position: relative;
  height: 100vh;
  min-width: 0;
  overflow: hidden;
  font-family: system-ui, sans-serif;
  background: #f5f5f5;
}
.topbar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 12px;
  background: #222;
  color: #fff;
}
.char-label {
  font-size: 20px;
  font-weight: 700;
  min-width: 24px;
  text-align: center;
}
.hint {
  position: absolute;
  right: 16px;
  font-size: 12px;
  opacity: 0.7;
}
.nav-arrow {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid #555;
  background: #333;
  color: #fff;
  cursor: pointer;
}
.canvas-area {
  height: calc(100% - 56px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
}
.caption {
  font-size: 12px;
  color: #666;
}
.tab {
  position: fixed;
  border: none;
  background: #222;
  color: #fff;
  cursor: pointer;
  font-size: 12px;
  padding: 8px 10px;
  border-radius: 6px;
  z-index: 500;
}
.tab-left {
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  border-radius: 0 6px 6px 0;
}
.tab-bottom {
  left: 50%;
  bottom: 64px;
  transform: translateX(-50%);
  border-radius: 6px 6px 0 0;
}
.drawer {
  position: fixed;
  background: #fff;
  box-shadow: 0 0 24px rgba(0, 0, 0, 0.25);
  z-index: 400;
  padding: 12px;
}
.drawer-left {
  left: 0;
  top: 0;
  bottom: 0;
  width: 240px;
  overflow-y: auto;
}
.drawer-bottom {
  left: 0;
  right: 0;
  bottom: 0;
  max-height: 200px;
  overflow-y: auto;
}
.drawer-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.drawer-header button {
  border: none;
  background: none;
  cursor: pointer;
  font-size: 14px;
}
.glyph-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(36px, 1fr));
  gap: 4px;
}
.glyph-tile {
  border: 1px solid transparent;
  background: none;
  padding: 2px;
  border-radius: 4px;
  cursor: pointer;
}
.glyph-tile.active {
  border-color: #ff5f2e;
  background: #fff1ec;
}
.preview-input {
  width: 100%;
  max-width: 400px;
  padding: 6px 8px;
  border: 1px solid #ccc;
  border-radius: 4px;
  margin-bottom: 8px;
}
.preview-render {
  display: flex;
  gap: 2px;
  flex-wrap: wrap;
}
.slide-left-enter-active,
.slide-left-leave-active {
  transition: transform 0.2s ease;
}
.slide-left-enter-from,
.slide-left-leave-to {
  transform: translateX(-100%);
}
.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.2s ease;
}
.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
}
</style>
