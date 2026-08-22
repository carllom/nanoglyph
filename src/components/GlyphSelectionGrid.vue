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
      <span class="glyph-tile__label">{{ String.fromCharCode(code) }} {{ hexLabel(code) }}</span>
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
  border: 1px solid var(--tile-border, #999999);
  cursor: pointer;
}

.glyph-tile--current {
  border-color: var(--tile-border-current, #2266dd);
  border-width: 2px;
}

.glyph-tile__label {
  font-family: monospace;
  font-size: 11px;
  white-space: pre;
}
</style>
