<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Grid } from '@/lib/bitmap'
import { GRID_PRESETS, GRID_SIZE_MAX, GRID_SIZE_MIN, validateGridSize } from '@/lib/gridSize'

const emit = defineEmits<{
  create: [name: string, grid: Grid]
}>()

const name = ref('')
const mode = ref<'preset' | 'custom'>('preset')
const presetIndex = ref(GRID_PRESETS.findIndex((p) => p.label === '8x8'))
const customWidth = ref(8)
const customHeight = ref(8)
const submitted = ref(false)

const selectedGrid = computed<Grid>(() =>
  mode.value === 'preset'
    ? (GRID_PRESETS[presetIndex.value]?.grid ?? { width: 8, height: 8 })
    : { width: customWidth.value, height: customHeight.value },
)

const nameError = computed(() => (name.value.trim().length === 0 ? 'Name is required.' : null))
const gridError = computed(() => validateGridSize(selectedGrid.value))

function selectPreset(index: number): void {
  mode.value = 'preset'
  presetIndex.value = index
}

function selectCustom(): void {
  mode.value = 'custom'
}

function onSubmit(): void {
  submitted.value = true
  if (nameError.value || gridError.value) return
  emit('create', name.value.trim(), selectedGrid.value)
}
</script>

<template>
  <form class="project-creation-form" @submit.prevent="onSubmit">
    <label>
      Project name
      <input v-model="name" type="text" data-testid="project-name-input" />
    </label>
    <p v-if="submitted && nameError" class="error" data-testid="name-error">{{ nameError }}</p>

    <fieldset>
      <legend>Grid size</legend>
      <div class="presets">
        <button
          v-for="(preset, index) in GRID_PRESETS"
          :key="preset.label"
          type="button"
          data-testid="grid-preset"
          :class="{ selected: mode === 'preset' && presetIndex === index }"
          @click="selectPreset(index)"
        >
          {{ preset.label }}
        </button>
        <button
          type="button"
          data-testid="grid-preset-custom"
          :class="{ selected: mode === 'custom' }"
          @click="selectCustom"
        >
          Custom
        </button>
      </div>

      <div v-if="mode === 'custom'" class="custom-size">
        <label>
          Width
          <input
            v-model.number="customWidth"
            type="number"
            :min="GRID_SIZE_MIN"
            :max="GRID_SIZE_MAX"
            step="1"
            data-testid="custom-width-input"
          />
        </label>
        <label>
          Height
          <input
            v-model.number="customHeight"
            type="number"
            :min="GRID_SIZE_MIN"
            :max="GRID_SIZE_MAX"
            step="1"
            data-testid="custom-height-input"
          />
        </label>
      </div>
      <p v-if="submitted && gridError" class="error" data-testid="grid-error">{{ gridError }}</p>
    </fieldset>

    <button type="submit" data-testid="create-project-submit">Create Project</button>
  </form>
</template>

<style scoped>
.project-creation-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 24em;
}

.presets {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

button[data-testid='grid-preset'],
button[data-testid='grid-preset-custom'] {
  padding: 6px 10px;
  border: 1px solid var(--tile-border, #999999);
  background: none;
  cursor: pointer;
}

button.selected {
  border-color: var(--tile-border-current, #2266dd);
  border-width: 2px;
}

.custom-size {
  display: flex;
  gap: 12px;
  margin-top: 8px;
}

.error {
  color: #c0392b;
  font-size: 0.9em;
}
</style>
