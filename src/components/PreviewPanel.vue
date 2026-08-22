<script setup lang="ts">
import { computed, ref } from 'vue'
import PreviewCanvas from '@/components/PreviewCanvas.vue'
import { useFontProjectStore } from '@/stores/fontProject'

const fontProject = useFontProjectStore()

const text = ref('Hello, World!')
const spacing = ref(1)

// Clamp to a non-negative integer regardless of what the number input lets
// through (empty, negative, fractional).
const safeSpacing = computed(() => Math.max(0, Math.trunc(spacing.value || 0)))

const scales = [1, 2, 3, 4]
</script>

<template>
  <div class="preview">
    <div class="preview__controls">
      <label class="preview__label">
        Preview text
        <input v-model="text" type="text" data-testid="preview-text-input" />
      </label>
      <label class="preview__label">
        Spacing
        <input
          v-model.number="spacing"
          type="number"
          min="0"
          step="1"
          data-testid="preview-spacing-input"
        />
      </label>
    </div>
    <div class="preview__scales">
      <div v-for="scale in scales" :key="scale" class="preview__scale" data-testid="preview-scale">
        <span class="preview__scale-label">{{ scale }}x</span>
        <PreviewCanvas
          :grid="fontProject.grid"
          :glyph-set="fontProject.glyphSet"
          :text="text"
          :spacing="safeSpacing"
          :scale="scale"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.preview {
  padding: 12px 16px;
  border-top: 1px solid var(--border-panel);
  background: var(--bg-panel);
}

.preview__controls {
  display: flex;
  gap: 16px;
  margin-bottom: 8px;
}

.preview__label {
  font-size: 12px;
  color: var(--text-muted);
}

.preview__scales {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

.preview__scale {
  display: flex;
  align-items: center;
  gap: 12px;
}

.preview__scale-label {
  font-family: monospace;
  color: var(--text-muted);
  width: 2em;
}
</style>
