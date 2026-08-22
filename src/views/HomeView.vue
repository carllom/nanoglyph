<script setup lang="ts">
import GlyphCanvas from '@/components/GlyphCanvas.vue'
import GlyphSelectionGrid from '@/components/GlyphSelectionGrid.vue'
import { useFontProjectStore } from '@/stores/fontProject'

const fontProject = useFontProjectStore()
</script>

<template>
  <main>
    <GlyphCanvas />
    <GlyphSelectionGrid
      :grid="fontProject.grid"
      :character-set="fontProject.characterSet"
      :glyph-set="fontProject.glyphSet"
      :current-char-code="fontProject.currentCharCode"
      @select="fontProject.selectGlyph"
    />
  </main>
</template>
