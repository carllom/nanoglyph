<script setup lang="ts">
import { watchEffect } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { useAutosave } from '@/persistence/useAutosave'

useAutosave()

// Full-bleed routes (the editor) opt out of the app shell's centered/padded
// layout entirely — toggled on <body> so main.css can style around it
// without every view needing to know about its own route meta.
const route = useRoute()
watchEffect(() => {
  document.body.classList.toggle('full-bleed', Boolean(route.meta.fullBleed))
})
</script>

<template>
  <RouterView />
</template>
