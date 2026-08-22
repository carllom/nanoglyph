import { test, expect } from '@playwright/test'

test('a multi-pixel mouse drag undoes/redoes as a single Stroke', async ({ page }) => {
  await page.goto('/')

  await page.getByTestId('project-name-input').fill('Stroke Undo Test Font')
  await page.getByTestId('create-project-submit').click()
  await expect(page.locator('.glyph-canvas')).toBeVisible()

  const pixel = (row: number, col: number) =>
    page.locator(`.glyph-canvas [data-testid="pixel"][data-row="${row}"][data-col="${col}"]`)

  // Real browser mouse events, not .click() -- down at (0,0), drag across
  // (0,1) and (0,2), then up, so this exercises the actual mousemove path
  // PixelGrid uses to paint intermediate cells during a drag.
  const first = await pixel(0, 0).boundingBox()
  const second = await pixel(0, 1).boundingBox()
  const third = await pixel(0, 2).boundingBox()
  expect(first).not.toBeNull()
  expect(second).not.toBeNull()
  expect(third).not.toBeNull()

  await page.mouse.move(first!.x + first!.width / 2, first!.y + first!.height / 2)
  await page.mouse.down()
  await page.mouse.move(second!.x + second!.width / 2, second!.y + second!.height / 2)
  await page.mouse.move(third!.x + third!.width / 2, third!.y + third!.height / 2)
  await page.mouse.up()

  await expect(pixel(0, 0)).toHaveClass(/pixel--on/)
  await expect(pixel(0, 1)).toHaveClass(/pixel--on/)
  await expect(pixel(0, 2)).toHaveClass(/pixel--on/)

  // One Undo reverts the whole three-pixel drag, not just the last pixel.
  await page.getByTestId('undo-button').click()

  await expect(pixel(0, 0)).not.toHaveClass(/pixel--on/)
  await expect(pixel(0, 1)).not.toHaveClass(/pixel--on/)
  await expect(pixel(0, 2)).not.toHaveClass(/pixel--on/)
  await expect(page.getByTestId('undo-button')).toBeDisabled()

  // One Redo re-applies the whole drag in one step.
  await page.getByTestId('redo-button').click()

  await expect(pixel(0, 0)).toHaveClass(/pixel--on/)
  await expect(pixel(0, 1)).toHaveClass(/pixel--on/)
  await expect(pixel(0, 2)).toHaveClass(/pixel--on/)
  await expect(page.getByTestId('redo-button')).toBeDisabled()
})
