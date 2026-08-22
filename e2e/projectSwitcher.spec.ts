import { test, expect } from '@playwright/test'

test('multiple named Font Projects can be listed, switched between, and edited independently', async ({
  page,
}) => {
  await page.goto('/')

  // Create the first project and paint a distinctive pixel.
  await page.getByTestId('project-name-input').fill('Alpha Font')
  await page.getByTestId('create-project-submit').click()
  await expect(page.locator('.glyph-canvas')).toBeVisible()
  await page.locator('.glyph-canvas [data-testid="pixel"][data-row="0"][data-col="0"]').click()

  // Create a second project via "New Project" -- it should be added to the
  // list, not replace the first. The switcher (and "New Project") only live
  // on the project list, so go back to it first.
  await page.getByTestId('back-to-projects').click()
  await page.getByTestId('new-project-button').click()
  await page.getByTestId('project-name-input').fill('Beta Font')
  await page.getByTestId('create-project-submit').click()
  await expect(page.locator('.glyph-canvas')).toBeVisible()
  await page.locator('.glyph-canvas [data-testid="pixel"][data-row="1"][data-col="1"]').click()

  await page.getByTestId('back-to-projects').click()
  const items = page.getByTestId('project-switcher-item')
  await expect(items).toHaveCount(2)
  await expect(items.filter({ hasText: 'Alpha Font' })).toBeVisible()
  await expect(items.filter({ hasText: 'Beta Font' })).toBeVisible()

  // Switch back to Alpha: its own edit should still be there, Beta's should not.
  await items.filter({ hasText: 'Alpha Font' }).click()
  await expect(
    page.locator('.glyph-canvas [data-testid="pixel"][data-row="0"][data-col="0"]'),
  ).toHaveClass(/pixel--on/)
  await expect(
    page.locator('.glyph-canvas [data-testid="pixel"][data-row="1"][data-col="1"]'),
  ).not.toHaveClass(/pixel--on/)

  // Switch to Beta: its own edit should be there, Alpha's should not.
  await page.getByTestId('back-to-projects').click()
  await items.filter({ hasText: 'Beta Font' }).click()
  await expect(
    page.locator('.glyph-canvas [data-testid="pixel"][data-row="1"][data-col="1"]'),
  ).toHaveClass(/pixel--on/)
  await expect(
    page.locator('.glyph-canvas [data-testid="pixel"][data-row="0"][data-col="0"]'),
  ).not.toHaveClass(/pixel--on/)
})
