<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { Grid } from '@/lib/bitmap'
import ProjectCreationForm from '@/components/ProjectCreationForm.vue'
import ProjectFileControls from '@/components/ProjectFileControls.vue'
import ProjectSwitcher from '@/components/ProjectSwitcher.vue'
import { createAndOpenProject } from '@/persistence/projectSwitcher'
import { useFontProjectStore } from '@/stores/fontProject'

const fontProject = useFontProjectStore()
const router = useRouter()

// Toggled by ProjectSwitcher's "New Project" button so the creation flow is
// reachable even while another project is open.
const creatingNew = ref(false)
const createError = ref<string | null>(null)

// A project becoming open — created, switched to, or imported — moves
// straight into the full-bleed editor. Not `immediate`, so simply landing
// here with a project already open (e.g. via the editor's "Back" button)
// does not bounce straight back out; it also covers a project that finishes
// restoring from autosave just after EditorView bounced back here because it
// wasn't open yet.
watch(
  () => fontProject.currentProjectId,
  (id) => {
    if (id) {
      creatingNew.value = false
      router.push({ name: 'editor' })
    }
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
  <main class="project-list">
    <h1>NanoGlyph</h1>
    <ProjectSwitcher @new-project="creatingNew = true" />
    <ProjectFileControls />
    <template v-if="fontProject.hasProject && !creatingNew">
      <button type="button" data-testid="continue-editing" @click="router.push({ name: 'editor' })">
        Continue editing &ldquo;{{ fontProject.name }}&rdquo;
      </button>
    </template>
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
  </main>
</template>

<style scoped>
.project-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: flex-start;
}
</style>
