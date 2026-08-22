<script setup lang="ts">
import { computed, useTemplateRef, watchEffect } from 'vue'
import type { Grid } from '@/lib/bitmap'
import { DEFAULT_COLORS, drawPreviewText, previewCanvasSize } from '@/lib/textPreview'

const props = defineProps<{
  grid: Grid
  glyphSet: Map<number, number[]>
  text: string
  spacing: number
  scale: number
}>()

const size = computed(() => previewCanvasSize(props.text, props.grid, props.spacing))

const canvasEl = useTemplateRef('canvasEl')

// Resolves the theme's ink/background tokens from the cascade rather than
// hardcoding them here, so the canvas stays in sync with --pixel-on/
// --pixel-off if the palette ever changes. Falls back to lib's own default
// (which happens to match Neutral Studio) if the stylesheet isn't loaded.
function resolveColor(canvas: HTMLCanvasElement, varName: string, fallback: string): string {
  const value = getComputedStyle(canvas).getPropertyValue(varName).trim()
  return value || fallback
}

// Sizing (canvas.width/height) and drawing happen together in one place:
// setting a canvas's width/height clears its bitmap as a side effect, so if
// that were done via a reactive `:width`/`:height` template binding instead,
// it could re-clear the canvas *after* this effect had already painted it,
// racing against the paint with nothing left to trigger a redraw.
watchEffect(
  () => {
    const canvas = canvasEl.value
    if (!canvas) return

    canvas.width = size.value.width
    canvas.height = size.value.height

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const colors = {
      on: resolveColor(canvas, '--pixel-on', DEFAULT_COLORS.on),
      off: resolveColor(canvas, '--pixel-off', DEFAULT_COLORS.off),
    }
    drawPreviewText(ctx, props.text, props.grid, props.glyphSet, props.spacing, colors)
  },
  { flush: 'post' },
)
</script>

<template>
  <canvas
    ref="canvasEl"
    class="preview-canvas"
    data-testid="preview-canvas"
    :style="{ width: `${size.width * scale}px`, height: `${size.height * scale}px` }"
  />
</template>

<style scoped>
.preview-canvas {
  display: block;
  image-rendering: -moz-crisp-edges;
  image-rendering: pixelated;
}
</style>
