<script setup lang="ts">
import { ref, watch } from 'vue'
import type { Grid } from '@/lib/bitmap'
import GlyphCanvas from '@/components/GlyphCanvas.vue'
import GlyphSelectionGrid from '@/components/GlyphSelectionGrid.vue'
import PreviewPanel from '@/components/PreviewPanel.vue'
import ProjectCreationForm from '@/components/ProjectCreationForm.vue'
import ProjectFileControls from '@/components/ProjectFileControls.vue'
import ProjectSwitcher from '@/components/ProjectSwitcher.vue'
import { createAndOpenProject } from '@/persistence/projectSwitcher'
import { useFontProjectStore } from '@/stores/fontProject'

const fontProject = useFontProjectStore()

// Toggled by ProjectSwitcher's "New Project" button so the creation flow is
// reachable even while another project is open. Any change of the open
// project's identity (creating, switching, importing) resolves it back to
// the editor.
const creatingNew = ref(false)
const createError = ref<string | null>(null)
watch(
  () => fontProject.currentProjectId,
  () => {
    creatingNew.value = false
  },
)

async function onCreate(name: string, grid: Grid): Promise<void> {
  createError.value = null
  try {
    await createAndOpenProject(name, grid)
  } catch (error) {
    console.error('Failed to create Font Project:', error)
    createError.value = 'Could not create the project. Please try again.'
  }
}
</script>

<template>
  <main>
    <ProjectSwitcher @new-project="creatingNew = true" />
    <ProjectFileControls />
    <template v-if="!fontProject.hasProject || creatingNew">
      <ProjectCreationForm @create="onCreate" />
      <p v-if="createError" class="error" data-testid="create-project-error">{{ createError }}</p>
      <button
        v-if="fontProject.hasProject"
        type="button"
        data-testid="cancel-new-project"
        @click="creatingNew = false"
      >
        Cancel
      </button>
    </template>
    <template v-else>
      <GlyphCanvas />
      <PreviewPanel />
      <GlyphSelectionGrid
        :grid="fontProject.grid"
        :character-set="fontProject.characterSet"
        :glyph-set="fontProject.glyphSet"
        :current-char-code="fontProject.currentCharCode"
        @select="fontProject.selectGlyph"
      />
    </template>
  </main>
</template>

<style scoped>
.error {
  color: #c0392b;
  font-size: 0.9em;
}
</style>
