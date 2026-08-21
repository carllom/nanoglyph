<!-- PROTOTYPE, wipe me — host route for issue #8 (editor layout). Gated to dev builds in the router. -->
<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import PrototypeSwitcher from '@/components/prototype/PrototypeSwitcher.vue'
import VariantA from './variants/VariantA.vue'
import VariantB from './variants/VariantB.vue'
import VariantC from './variants/VariantC.vue'

const variants = [
  { key: 'A', label: 'Sidebar workshop' },
  { key: 'B', label: 'Filmstrip workbench' },
  { key: 'C', label: 'Focused canvas + drawers' },
]

const route = useRoute()
const current = computed(() => (route.query.variant as string) ?? 'A')
</script>

<template>
  <VariantA v-if="current === 'A'" />
  <VariantB v-else-if="current === 'B'" />
  <VariantC v-else-if="current === 'C'" />
  <PrototypeSwitcher :variants="variants" />
</template>
