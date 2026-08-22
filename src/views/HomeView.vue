<script setup lang="ts">
import GlyphCanvas from '@/components/GlyphCanvas.vue'
import GlyphSelectionGrid from '@/components/GlyphSelectionGrid.vue'
import PreviewPanel from '@/components/PreviewPanel.vue'
import { useFontProjectStore } from '@/stores/fontProject'

const fontProject = useFontProjectStore()
</script>

<template>
  <main>
    <GlyphCanvas />
    <PreviewPanel />
    <GlyphSelectionGrid
      :grid="fontProject.grid"
      :character-set="fontProject.characterSet"
      :glyph-set="fontProject.glyphSet"
      :current-char-code="fontProject.currentCharCode"
      @select="fontProject.selectGlyph"
    />
  </main>
</template>
