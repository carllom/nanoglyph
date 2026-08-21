<!-- PROTOTYPE, wipe me — host route for issue #9 (visual theme / color palette). Dev-only, see router. -->
<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import PrototypeSwitcher from '@/components/prototype/PrototypeSwitcher.vue'
import EditorShell from './colorthemes/EditorShell.vue'
import { THEMES } from './colorthemes/tokens'

const route = useRoute()
const currentTheme = computed(() => {
  const key = (route.query.variant as string) ?? THEMES[0]!.key
  return THEMES.find((t) => t.key === key) ?? THEMES[0]!
})

const switcherVariants = THEMES.map((t) => ({ key: t.key, label: t.label }))
</script>

<template>
  <div :style="currentTheme.vars">
    <EditorShell />
  </div>
  <PrototypeSwitcher :variants="switcherVariants" />
</template>
