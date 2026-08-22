<script setup lang="ts">
import { ref } from 'vue'
import { downloadProjectFile, readProjectFile } from '@/persistence/projectFileTransfer'
import { useFontProjectStore } from '@/stores/fontProject'

const fontProject = useFontProjectStore()
const fileInput = ref<HTMLInputElement>()
const importError = ref<string | null>(null)

function exportProject(): void {
  downloadProjectFile({
    name: fontProject.name,
    grid: fontProject.grid,
    characterSet: fontProject.characterSet,
    glyphSet: fontProject.glyphSet,
  })
}

function promptImport(): void {
  fileInput.value?.click()
}

async function onFileSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  // Importing replaces the current Font Project outright (autosave then
  // immediately persists over the old one), so confirm before discarding
  // in-progress work the user hasn't exported themselves.
  if (
    fontProject.hasProject &&
    !window.confirm('Importing will replace the current project. Continue?')
  ) {
    return
  }

  try {
    const result = await readProjectFile(file)
    if (!result.ok) {
      importError.value = result.error
      return
    }
    importError.value = null
    fontProject.restoreProject(result.value)
  } catch {
    importError.value = 'Could not read the selected file.'
  }
}
</script>

<template>
  <div class="project-file-controls">
    <button
      v-if="fontProject.hasProject"
      type="button"
      data-testid="export-project-button"
      @click="exportProject"
    >
      Export Project File
    </button>
    <button type="button" data-testid="import-project-button" @click="promptImport">
      Import Project File
    </button>
    <input
      ref="fileInput"
      type="file"
      accept=".json,application/json"
      data-testid="import-project-input"
      class="visually-hidden"
      @change="onFileSelected"
    />
    <p v-if="importError" class="error" data-testid="import-error">{{ importError }}</p>
  </div>
</template>

<style scoped>
.project-file-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}

.error {
  color: #c0392b;
  font-size: 0.9em;
}
</style>
