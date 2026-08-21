<!-- PROTOTYPE, wipe me — shared pixel-grid renderer for the editor-layout prototype (issue #8). -->
<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    rows: number[]
    width: number
    height: number
    cellSize?: number
    interactive?: boolean
    gridlines?: boolean
    border?: boolean
    borderColor?: string
  }>(),
  { cellSize: 8, interactive: false, gridlines: true, border: true, borderColor: '#333' },
)

const emit = defineEmits<{ 'update:rows': [number[]] }>()

let dragMode: 'paint' | 'erase' | null = null

function bit(row: number, col: number) {
  return ((props.rows[row] ?? 0) >> col) & 1
}

function setBit(row: number, col: number, value: 0 | 1) {
  if (!props.interactive) return
  const next = props.rows.slice()
  next[row] = value ? (next[row] ?? 0) | (1 << col) : (next[row] ?? 0) & ~(1 << col)
  emit('update:rows', next)
}

function onMouseDown(row: number, col: number, e: MouseEvent) {
  if (!props.interactive) return
  dragMode = e.button === 2 ? 'erase' : 'paint'
  setBit(row, col, dragMode === 'paint' ? 1 : 0)
}

function onMouseEnter(row: number, col: number) {
  if (dragMode) setBit(row, col, dragMode === 'paint' ? 1 : 0)
}

function onMouseUp() {
  dragMode = null
}

function rowOf(i: number) {
  return Math.floor(i / props.width)
}
function colOf(i: number) {
  return i % props.width
}

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${props.width}, ${props.cellSize}px)`,
  gridTemplateRows: `repeat(${props.height}, ${props.cellSize}px)`,
}))
</script>

<template>
  <div
    class="pixel-grid"
    :class="{ interactive, gridlines, bordered: border }"
    :style="gridStyle"
    @mouseup="onMouseUp"
    @mouseleave="onMouseUp"
  >
    <div
      v-for="cell in width * height"
      :key="cell"
      class="cell"
      :class="{ on: bit(rowOf(cell - 1), colOf(cell - 1)) === 1 }"
      @mousedown.prevent="onMouseDown(rowOf(cell - 1), colOf(cell - 1), $event)"
      @mouseenter="onMouseEnter(rowOf(cell - 1), colOf(cell - 1))"
      @contextmenu.prevent
    />
  </div>
</template>

<style scoped>
.pixel-grid {
  display: grid;
  gap: 1px;
  background: v-bind(borderColor);
  width: max-content;
}
.cell {
  background: var(--pixel-off, #fff);
}
.cell.on {
  background: var(--pixel-on, #111);
}
.pixel-grid.interactive .cell {
  cursor: pointer;
}
.pixel-grid:not(.gridlines) {
  gap: 0;
  background: none;
}
.pixel-grid.bordered {
  border: 1px solid v-bind(borderColor);
}
</style>
