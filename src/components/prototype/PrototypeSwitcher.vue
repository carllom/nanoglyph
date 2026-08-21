<!-- PROTOTYPE, wipe me — floating variant switcher, per the prototype skill's UI convention. -->
<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const props = defineProps<{ variants: { key: string; label: string }[] }>()
const route = useRoute()
const router = useRouter()

const currentIndex = computed(() => {
  const key = (route.query.variant as string) ?? props.variants[0]!.key
  const idx = props.variants.findIndex((v) => v.key === key)
  return idx === -1 ? 0 : idx
})
const current = computed(() => props.variants[currentIndex.value]!)

function go(delta: number) {
  const next = (currentIndex.value + delta + props.variants.length) % props.variants.length
  router.replace({ query: { ...route.query, variant: props.variants[next]!.key } })
}

function onKey(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return
  if (target?.isContentEditable) return
  if (e.key === 'ArrowLeft') go(-1)
  if (e.key === 'ArrowRight') go(1)
}

onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="prototype-switcher">
    <button @click="go(-1)" aria-label="Previous variant">←</button>
    <span class="label">{{ current.key }} — {{ current.label }}</span>
    <button @click="go(1)" aria-label="Next variant">→</button>
  </div>
</template>

<style scoped>
.prototype-switcher {
  position: fixed;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 12px;
  background: #ff5f2e;
  color: #fff;
  padding: 8px 16px;
  border-radius: 999px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);
  font: 600 13px/1.2 system-ui, sans-serif;
  z-index: 9999;
}
.prototype-switcher button {
  background: rgba(255, 255, 255, 0.2);
  border: none;
  color: #fff;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
}
.prototype-switcher button:hover {
  background: rgba(255, 255, 255, 0.35);
}
</style>
