import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/about',
      name: 'about',
      // route level code-splitting
      // this generates a separate chunk (About.[hash].js) for this route
      // which is lazy-loaded when the route is visited.
      component: () => import('../views/AboutView.vue'),
    },
    // PROTOTYPE, wipe me — issue #9 (visual theme / color palette). Dev-only, never in production builds.
    ...(import.meta.env.DEV
      ? [
          {
            path: '/prototype/color-theme',
            name: 'prototype-color-theme',
            component: () => import('../views/prototype/ColorThemePrototype.vue'),
            meta: { fullBleed: true },
          },
        ]
      : []),
  ],
})

export default router
