<script setup lang="ts">
import { watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import GlyphCanvas from '@/components/GlyphCanvas.vue'
import GlyphSelectionGrid from '@/components/GlyphSelectionGrid.vue'
import PreviewPanel from '@/components/PreviewPanel.vue'
import ProjectFileControls from '@/components/ProjectFileControls.vue'
import { useFontProjectStore } from '@/stores/fontProject'

const fontProject = useFontProjectStore()
const router = useRouter()

// A direct visit/refresh with no Font Project open (or one still mid-restore
// from autosave) bounces back to the project list rather than rendering a
// broken editor. ProjectListView's own watcher forwards back here
// automatically once a restore actually lands.
watchEffect(() => {
  if (!fontProject.hasProject) router.replace({ name: 'projects' })
})
</script>

<template>
  <div v-if="fontProject.hasProject" class="editor">
    <header class="editor__header">
      <button
        type="button"
        data-testid="back-to-projects"
        @click="router.push({ name: 'projects' })"
      >
        &larr; Projects
      </button>
      <strong class="editor__name">{{ fontProject.name }}</strong>
      <span class="editor__badge"
        >{{ fontProject.grid.width }}&times;{{ fontProject.grid.height }}</span
      >
      <ProjectFileControls class="editor__file-controls" />
    </header>

    <aside class="editor__sidebar">
      <GlyphSelectionGrid
        :grid="fontProject.grid"
        :character-set="fontProject.characterSet"
        :glyph-set="fontProject.glyphSet"
        :current-char-code="fontProject.currentCharCode"
        @select="fontProject.selectGlyph"
      />
    </aside>

    <main class="editor__canvas">
      <GlyphCanvas />
    </main>

    <section class="editor__preview">
      <PreviewPanel />
    </section>
  </div>
</template>

<style scoped>
.editor {
  display: grid;
  grid-template-columns: 300px 1fr;
  grid-template-rows: auto 1fr auto;
  grid-template-areas:
    'header header'
    'sidebar canvas'
    'sidebar preview';
  height: 100vh;
  min-width: 0;
}

.editor__header {
  grid-area: header;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background: var(--bg-header);
  color: var(--text-header);
}

.editor__header button {
  color: var(--text-header);
  background: var(--bg-chip);
  border-color: var(--bg-chip);
}

.editor__badge {
  background: var(--bg-chip);
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
}

.editor__file-controls {
  margin-left: auto;
}

.editor__file-controls :deep(button) {
  color: var(--text-header);
  background: var(--bg-chip);
  border-color: var(--bg-chip);
}

.editor__sidebar {
  grid-area: sidebar;
  overflow-y: auto;
  border-right: 1px solid var(--border-panel);
  background: var(--bg-panel);
  padding: 8px;
}

.editor__canvas {
  grid-area: canvas;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  overflow: auto;
}

.editor__preview {
  grid-area: preview;
}
</style>
