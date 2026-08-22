<script setup lang="ts">
import PixelGrid from '@/components/PixelGrid.vue'
import { type Grid, blankGlyph } from '@/lib/bitmap'
import { hexLabel } from '@/lib/characterSet'

const props = defineProps<{
  grid: Grid
  characterSet: number[]
  glyphSet: Map<number, number[]>
  currentCharCode: number
}>()

const emit = defineEmits<{
  select: [code: number]
}>()

function bitmapFor(code: number): number[] {
  return props.glyphSet.get(code) ?? blankGlyph(props.grid.height)
}
</script>

<template>
  <div class="glyph-selection-grid">
    <button
      v-for="code in characterSet"
      :key="code"
      type="button"
      class="glyph-tile"
      :class="{ 'glyph-tile--current': code === currentCharCode }"
      :aria-pressed="code === currentCharCode"
      data-testid="glyph-tile"
      :data-code="code"
      @click="emit('select', code)"
    >
      <span class="glyph-tile__label">
        <span class="glyph-tile__char">{{ String.fromCharCode(code) }}</span>
        <span class="glyph-tile__hex">{{ hexLabel(code) }}</span>
      </span>
      <PixelGrid
        :grid="grid"
        :bitmap="bitmapFor(code)"
        :pixel-size="4"
        :show-grid-lines="false"
        :bordered="false"
      />
    </button>
  </div>
</template>

<style scoped>
.glyph-selection-grid {
  display: grid;
  grid-template-columns: repeat(4, auto);
  gap: 8px;
}

.glyph-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px;
  background: none;
  border: 1px solid var(--tile-line);
  border-radius: 4px;
  cursor: pointer;
}

.glyph-tile:hover {
  background: var(--accent-bg);
}

.glyph-tile--current {
  border-color: var(--accent);
  background: var(--accent-bg);
  border-width: 2px;
}

.glyph-tile__label {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-family: monospace;
  line-height: 1.3;
}

.glyph-tile__char {
  font-size: 13px;
  color: var(--text-primary);
}

.glyph-tile__hex {
  font-size: 10px;
  color: var(--text-muted);
}
</style>
