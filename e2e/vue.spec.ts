import { test, expect } from '@playwright/test'

// See here how to get started:
// https://playwright.dev/docs/intro
test('mounts the app shell', async ({ page }) => {
  await page.goto('/')
  // #app is present in the static HTML before Vue runs, so assert on
  // something only Vue Router renders after a successful mount.
  await expect(page.locator('#app main')).toBeAttached()
})
