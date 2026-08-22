<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { listSavedProjects, type SavedProjectSummary } from '@/persistence/autosave'
import { switchToProject } from '@/persistence/projectSwitcher'
import { useFontProjectStore } from '@/stores/fontProject'

const emit = defineEmits<{
  newProject: []
}>()

const fontProject = useFontProjectStore()
const projects = ref<SavedProjectSummary[]>([])

async function refresh(): Promise<void> {
  projects.value = await listSavedProjects()
}

onMounted(refresh)
// Re-list whenever the open project's identity changes: creating,
// switching, and importing all add/select a project, so the list (or which
// entry is current) may be stale otherwise.
watch(() => fontProject.currentProjectId, refresh)

function select(id: string): void {
  switchToProject(id).catch((error: unknown) => {
    console.error('Failed to switch Font Project:', error)
  })
}
</script>

<template>
  <div class="project-switcher">
    <ul v-if="projects.length > 0" class="project-switcher__list">
      <li v-for="project in projects" :key="project.id">
        <button
          type="button"
          data-testid="project-switcher-item"
          :class="{
            'project-switcher__item--current': project.id === fontProject.currentProjectId,
          }"
          :aria-current="project.id === fontProject.currentProjectId"
          @click="select(project.id)"
        >
          {{ project.name }}
        </button>
      </li>
    </ul>
    <button type="button" data-testid="new-project-button" @click="emit('newProject')">
      New Project
    </button>
  </div>
</template>

<style scoped>
.project-switcher {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.project-switcher__list {
  display: flex;
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.project-switcher__list button {
  padding: 4px 10px;
  border: 1px solid var(--tile-border, #999999);
  background: none;
  cursor: pointer;
}

.project-switcher__item--current {
  border-color: var(--tile-border-current, #2266dd);
  border-width: 2px;
}
</style>
