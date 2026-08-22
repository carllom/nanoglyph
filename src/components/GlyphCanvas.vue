<script setup lang="ts">
import PixelGrid from '@/components/PixelGrid.vue'
import { useFontProjectStore } from '@/stores/fontProject'

const fontProject = useFontProjectStore()
</script>

<template>
  <PixelGrid
    :grid="fontProject.grid"
    :bitmap="fontProject.glyph"
    interactive
    @paint="fontProject.paintPixel"
    @erase="fontProject.erasePixel"
  />
</template>
