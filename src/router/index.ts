import { createRouter, createWebHistory } from 'vue-router'
import ProjectListView from '../views/ProjectListView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'projects',
      component: ProjectListView,
    },
    {
      path: '/editor',
      name: 'editor',
      // Full-bleed: opts out of the app shell's centered/padded layout —
      // see App.vue and main.css.
      component: () => import('../views/EditorView.vue'),
      meta: { fullBleed: true },
    },
  ],
})

export default router
