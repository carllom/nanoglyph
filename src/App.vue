<script setup lang="ts">
import { RouterView } from 'vue-router'
import { useAutosave } from '@/persistence/useAutosave'

useAutosave()
</script>

<template>
  <RouterView />
</template>
