<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import PixelGrid from '@/components/PixelGrid.vue'
import { hexLabel } from '@/lib/characterSet'
import { useFontProjectStore } from '@/stores/fontProject'

const fontProject = useFontProjectStore()

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowRight') {
    event.preventDefault()
    fontProject.nextGlyph()
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault()
    fontProject.prevGlyph()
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
    </div>
    <PixelGrid
      :grid="fontProject.grid"
      :bitmap="fontProject.glyph"
      interactive
      @paint="fontProject.paintPixel"
      @erase="fontProject.erasePixel"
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
</style>
