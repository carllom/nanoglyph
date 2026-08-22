<script setup lang="ts">
import { ref } from 'vue'
import { updateProjectMetadata } from '@/persistence/autosave'
import { downloadProjectFile, readProjectFile } from '@/persistence/projectFileTransfer'
import { importAndOpenProject } from '@/persistence/projectSwitcher'
import { useFontProjectStore } from '@/stores/fontProject'

const fontProject = useFontProjectStore()
const fileInput = ref<HTMLInputElement>()
const importError = ref<string | null>(null)

function exportProject(): void {
  const fileName = downloadProjectFile(fontProject.projectState)
  const id = fontProject.currentProjectId
  if (!id) return
  fontProject.markSynced()
  updateProjectMetadata(id, { sourceFileName: fileName, dirty: false }).catch((error: unknown) => {
    console.error('Failed to record the exported Project File name:', error)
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

  importError.value = null

  const result = await readProjectFile(file)
  if (!result.ok) {
    importError.value = result.error
    return
  }
  // Imports open as a new, independent Font Project (added to the saved
  // list) rather than overwriting whatever's currently open — the
  // currently open project is saved first, not discarded.
  try {
    await importAndOpenProject(result.value, file.name)
  } catch (error) {
    console.error('Failed to import Project File:', error)
    importError.value = 'Could not import the project. Please try again.'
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
</style>
