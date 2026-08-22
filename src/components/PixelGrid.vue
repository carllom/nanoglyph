<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { type Grid, isBitSet } from '@/lib/bitmap'

const props = withDefaults(
  defineProps<{
    grid: Grid
    bitmap: number[]
    interactive?: boolean
    pixelSize?: number
    showGridLines?: boolean
    bordered?: boolean
  }>(),
  {
    interactive: false,
    pixelSize: 32,
    showGridLines: true,
    bordered: true,
  },
)

const emit = defineEmits<{
  paint: [row: number, col: number]
  erase: [row: number, col: number]
  strokeStart: []
  strokeEnd: []
}>()

const cells = computed(() => {
  const list: { row: number; col: number }[] = []
  for (let row = 0; row < props.grid.height; row++) {
    for (let col = 0; col < props.grid.width; col++) {
      list.push({ row, col })
    }
  }
  return list
})

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${props.grid.width}, ${props.pixelSize}px)`,
  gridTemplateRows: `repeat(${props.grid.height}, ${props.pixelSize}px)`,
}))

const gridEl = useTemplateRef('gridEl')

// Left button paints, right button erases, for as long as the button stays
// held while the pointer moves — a click-drag stroke. Cell coordinates come
// from the pointer position within the container (not per-cell events), and
// `event.buttons` is re-checked on every move, so a button released outside
// the grid is noticed immediately instead of leaving a stroke "stuck" on.
const dragButton = ref<0 | 2 | null>(null)
const lastCell = ref<{ row: number; col: number } | null>(null)

function cellAt(event: MouseEvent): { row: number; col: number } | null {
  const rect = gridEl.value?.getBoundingClientRect()
  if (!rect) return null
  const col = Math.floor((event.clientX - rect.left) / props.pixelSize)
  const row = Math.floor((event.clientY - rect.top) / props.pixelSize)
  if (row < 0 || row >= props.grid.height || col < 0 || col >= props.grid.width) return null
  return { row, col }
}

function apply(row: number, col: number, button: 0 | 2) {
  if (button === 0) emit('paint', row, col)
  else emit('erase', row, col)
}

// Walks every cell between the last painted cell and the new one, so a fast
// drag that skips intermediate `mousemove` events still yields a contiguous
// stroke instead of a dotted line.
function applyLine(
  from: { row: number; col: number },
  to: { row: number; col: number },
  button: 0 | 2,
) {
  const dr = to.row - from.row
  const dc = to.col - from.col
  const steps = Math.max(Math.abs(dr), Math.abs(dc))
  for (let i = 1; i <= steps; i++) {
    const row = from.row + Math.round((dr * i) / steps)
    const col = from.col + Math.round((dc * i) / steps)
    apply(row, col, button)
  }
}

// Only emits strokeEnd when a drag was actually in progress, so this stays
// safe as the single choke point for every release path (mouseup,
// mouseleave, and the button-released-outside-the-grid check in
// onGridMouseMove below) without ever emitting a spurious empty Stroke.
function stopDrag() {
  if (dragButton.value === null) return
  dragButton.value = null
  lastCell.value = null
  emit('strokeEnd')
}

function onGridMouseDown(event: MouseEvent) {
  if (!props.interactive) return
  if (event.button !== 0 && event.button !== 2) return
  const cell = cellAt(event)
  if (!cell) return
  dragButton.value = event.button as 0 | 2
  lastCell.value = cell
  emit('strokeStart')
  apply(cell.row, cell.col, dragButton.value)
}

function onGridMouseMove(event: MouseEvent) {
  if (dragButton.value === null) return
  const heldBit = dragButton.value === 0 ? 1 : 2
  if ((event.buttons & heldBit) === 0) {
    stopDrag()
    return
  }
  const cell = cellAt(event)
  if (!cell) return
  if (lastCell.value && lastCell.value.row === cell.row && lastCell.value.col === cell.col) return
  if (lastCell.value) {
    applyLine(lastCell.value, cell, dragButton.value)
  } else {
    apply(cell.row, cell.col, dragButton.value)
  }
  lastCell.value = cell
}
</script>

<template>
  <div
    ref="gridEl"
    class="pixel-grid"
    :class="{ 'pixel-grid--interactive': interactive, 'pixel-grid--borderless': !bordered }"
    :style="gridStyle"
    @mousedown="onGridMouseDown"
    @mousemove="onGridMouseMove"
    @mouseup="stopDrag"
    @mouseleave="stopDrag"
    @contextmenu.prevent
  >
    <div
      v-for="cell in cells"
      :key="`${cell.row}-${cell.col}`"
      class="pixel"
      :class="{
        'pixel--on': isBitSet(bitmap, grid, cell.row, cell.col),
        'pixel--no-lines': !showGridLines,
      }"
      data-testid="pixel"
      :data-row="cell.row"
      :data-col="cell.col"
    />
  </div>
</template>

<style scoped>
.pixel-grid {
  display: inline-grid;
  border: 1px solid var(--canvas-line);
}

.pixel {
  background-color: var(--pixel-off);
  border: 1px solid var(--canvas-line);
}

.pixel--on {
  background-color: var(--pixel-on);
}

.pixel-grid--interactive {
  cursor: pointer;
  user-select: none;
}

.pixel-grid--borderless {
  border: none;
}

.pixel--no-lines {
  border: none;
}
</style>
