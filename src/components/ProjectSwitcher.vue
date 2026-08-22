<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { Pencil, Trash2 } from '@lucide/vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { formatUpdatedAt } from '@/lib/formatTimestamp'
import { listSavedProjects, type SavedProjectSummary } from '@/persistence/autosave'
import { deleteProject, renameProject, switchToProject } from '@/persistence/projectSwitcher'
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

// Inline rename: at most one row is being renamed at a time, tracked by id
// rather than mutating `projects` in place, so a stray refresh() mid-edit
// (e.g. another tab creating a project) can't clobber the draft.
const renamingId = ref<string | null>(null)
const renameDraft = ref('')
const renameError = ref<string | null>(null)

function startRename(project: SavedProjectSummary): void {
  renamingId.value = project.id
  renameDraft.value = project.name
  renameError.value = null
}

function cancelRename(): void {
  renamingId.value = null
  renameError.value = null
}

// Shared by Enter and blur: blur-to-save matches the inline-rename
// convention most users already know (VS Code, Notion, Trello); Escape is
// the explicit way to discard instead.
async function confirmRename(id: string): Promise<void> {
  if (renamingId.value !== id) return
  const ok = await renameProject(id, renameDraft.value)
  // Re-check rather than assuming this row is still the one being renamed:
  // a blur triggered by clicking another row's rename button can start this
  // very call, then synchronously open that other row's editor before this
  // await resolves. Only touch renamingId/renameError if this row is still
  // the active one — otherwise doing so would clobber the other row's
  // now-open, in-progress edit. The underlying rename itself already
  // happened either way, so still refresh the list to show it.
  if (renamingId.value === id) {
    if (!ok) {
      renameError.value = 'Name is required.'
      return
    }
    renamingId.value = null
    renameError.value = null
  }
  if (ok) await refresh()
}

const deleteTarget = ref<SavedProjectSummary | null>(null)

function requestDelete(project: SavedProjectSummary): void {
  deleteTarget.value = project
}

async function performDelete(): Promise<void> {
  const project = deleteTarget.value
  deleteTarget.value = null
  if (!project) return
  try {
    await deleteProject(project.id)
  } catch (error) {
    console.error('Failed to delete Font Project:', error)
  }
  await refresh()
}
</script>

<template>
  <div class="project-switcher">
    <table v-if="projects.length > 0" class="project-table" data-testid="project-table">
      <caption class="visually-hidden">
        Saved Font Projects
      </caption>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Size</th>
          <th scope="col">Glyphs</th>
          <th scope="col">Last updated</th>
          <th scope="col">Source file</th>
          <th scope="col"><span class="visually-hidden">Unsaved changes</span></th>
          <th scope="col"><span class="visually-hidden">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="project in projects"
          :key="project.id"
          data-testid="project-table-row"
          :class="{ 'project-table__row--current': project.id === fontProject.currentProjectId }"
        >
          <td class="project-table__name">
            <template v-if="renamingId === project.id">
              <input
                v-model="renameDraft"
                type="text"
                data-testid="rename-input"
                autofocus
                @keydown.enter="confirmRename(project.id)"
                @keydown.esc="cancelRename"
                @blur="confirmRename(project.id)"
              />
              <p v-if="renameError" class="error" data-testid="rename-error">{{ renameError }}</p>
            </template>
            <template v-else>
              <button
                type="button"
                data-testid="project-table-open"
                :class="{
                  'project-table__open--current': project.id === fontProject.currentProjectId,
                }"
                :aria-current="project.id === fontProject.currentProjectId"
                @click="select(project.id)"
              >
                {{ project.name }}
              </button>
              <button
                type="button"
                data-testid="project-table-rename"
                class="project-table__icon-button"
                :aria-label="`Rename ${project.name}`"
                @click="startRename(project)"
              >
                <Pencil :size="14" />
              </button>
            </template>
          </td>
          <td>{{ project.grid.width }}&times;{{ project.grid.height }}</td>
          <td>{{ project.glyphCount }}</td>
          <td>{{ formatUpdatedAt(project.lastUpdatedAt) }}</td>
          <td>{{ project.sourceFileName ?? '—' }}</td>
          <td>
            <span
              v-if="project.dirty"
              class="project-table__dirty-dot"
              data-testid="dirty-indicator"
              role="img"
              :aria-label="`${project.name} has unsaved changes`"
              :title="`${project.name} has unsaved changes`"
            ></span>
          </td>
          <td>
            <button
              type="button"
              data-testid="project-table-delete"
              class="project-table__icon-button"
              :aria-label="`Delete ${project.name}`"
              @click="requestDelete(project)"
            >
              <Trash2 :size="14" />
            </button>
          </td>
        </tr>
      </tbody>
    </table>
    <button type="button" data-testid="new-project-button" @click="emit('newProject')">
      New Project
    </button>

    <ConfirmDialog
      :open="deleteTarget !== null"
      title="Delete Font Project?"
      :message="`Delete “${deleteTarget?.name}”? This cannot be undone.`"
      confirm-label="Delete"
      @confirm="performDelete"
      @cancel="deleteTarget = null"
    />
  </div>
</template>

<style scoped>
.project-switcher {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

.project-table {
  border-collapse: collapse;
  width: 100%;
}

.project-table th,
.project-table td {
  padding: 6px 10px;
  text-align: left;
  border-bottom: 1px solid var(--tile-line);
  white-space: nowrap;
}

.project-table__row--current {
  background: var(--accent-bg);
}

.project-table__name {
  display: flex;
  align-items: center;
  gap: 4px;
}

.project-table__open--current {
  border-color: var(--accent);
  border-width: 2px;
}

.project-table__icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  border: 1px solid transparent;
}

.project-table__icon-button:hover {
  border-color: var(--tile-line);
}

.project-table__dirty-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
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
