<script setup lang="ts">
import GlyphCanvas from '@/components/GlyphCanvas.vue'
import GlyphSelectionGrid from '@/components/GlyphSelectionGrid.vue'
import PreviewPanel from '@/components/PreviewPanel.vue'
import ProjectCreationForm from '@/components/ProjectCreationForm.vue'
import ProjectFileControls from '@/components/ProjectFileControls.vue'
import { useFontProjectStore } from '@/stores/fontProject'

const fontProject = useFontProjectStore()
</script>

<template>
  <main>
    <ProjectFileControls />
    <ProjectCreationForm v-if="!fontProject.hasProject" @create="fontProject.createProject" />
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
