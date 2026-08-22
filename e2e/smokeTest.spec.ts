import { test, expect, type Locator } from '@playwright/test'

async function pixelColor(canvas: Locator, x: number, y: number): Promise<string> {
  return canvas.evaluate((el, [px, py]: [number, number]) => {
    const ctx = (el as HTMLCanvasElement).getContext('2d')
    if (!ctx) throw new Error('2D context unavailable')
    const [r, g, b, a] = ctx.getImageData(px, py, 1, 1).data
    return `${r},${g},${b},${a}`
  }, [x, y])
}

test('full user journey: create, paint, preview updates, reload restores autosave', async ({
  page,
}) => {
  await page.goto('/')

  await page.getByTestId('project-name-input').fill('Smoke Test Font')
  await page.getByTestId('create-project-submit').click()
  await expect(page.locator('.glyph-canvas')).toBeVisible()

  // The default 8x8 project opens on the first character in the set (a
  // space, code 32/0x20), which is also the space in the default preview
  // text "Hello, World!" -- painting its origin pixel should show up there
  // without changing the preview text or the selected glyph.
  await expect(page.getByTestId('current-glyph-label')).toContainText('0x20')

  const previewCanvas = page.getByTestId('preview-scale').first().getByTestId('preview-canvas')
  // Origin x of the space glyph within the preview canvas: it's the 7th
  // character (index 6) in "Hello, World!" (H-e-l-l-o-,-<space>-W-o-r-l-d-!),
  // each glyph 8px wide with 1px spacing between glyphs.
  const spaceOriginX = 6 * (8 + 1)

  const beforePaint = await pixelColor(previewCanvas, spaceOriginX, 0)
  const neighborBeforePaint = await pixelColor(previewCanvas, spaceOriginX + 1, 0)
  expect(beforePaint).toBe(neighborBeforePaint)

  await page.locator('.glyph-canvas [data-testid="pixel"][data-row="0"][data-col="0"]').click()
  await expect(
    page.locator('.glyph-canvas [data-testid="pixel"][data-row="0"][data-col="0"]'),
  ).toHaveClass(/pixel--on/)

  const afterPaint = await pixelColor(previewCanvas, spaceOriginX, 0)
  const neighborAfterPaint = await pixelColor(previewCanvas, spaceOriginX + 1, 0)
  expect(afterPaint).not.toBe(beforePaint)
  expect(afterPaint).not.toBe(neighborAfterPaint)

  // Wait for the autosave (debounced 500ms -- see
  // src/persistence/useAutosave.ts) to actually land in IndexedDB before
  // reloading, by polling for the painted bit itself (painting row 0 col 0
  // sets the row's high bit, 128, in an 8-wide bitmap), rather than sleeping
  // for a fixed duration and hoping the write won the race.
  await expect(async () => {
    const paintedBit = await page.evaluate(
      () =>
        new Promise<number>((resolve, reject) => {
          const openRequest = indexedDB.open('nanoglyph')
          openRequest.onerror = () => reject(openRequest.error as Error)
          openRequest.onsuccess = () => {
            const db = openRequest.result
            const cursorRequest = db
              .transaction('projectFile', 'readonly')
              .objectStore('projectFile')
              .openCursor()
            cursorRequest.onerror = () => {
              db.close()
              reject(cursorRequest.error as Error)
            }
            cursorRequest.onsuccess = () => {
              const cursor = cursorRequest.result
              if (!cursor) {
                db.close()
                resolve(0)
                return
              }
              const record = cursor.value as { glyphs?: Record<string, number[]> } | undefined
              const bit = record?.glyphs?.['32']?.[0] ?? 0
              if (bit !== 0) {
                db.close()
                resolve(bit)
                return
              }
              cursor.continue()
            }
          }
        }),
    )
    expect(paintedBit).not.toBe(0)
  }).toPass({ timeout: 5000 })

  await page.reload()

  await expect(page.locator('.glyph-canvas')).toBeVisible()
  await expect(
    page.locator('.glyph-canvas [data-testid="pixel"][data-row="0"][data-col="0"]'),
  ).toHaveClass(/pixel--on/)

  const restoredPreviewCanvas = page
    .getByTestId('preview-scale')
    .first()
    .getByTestId('preview-canvas')
  const restoredPixel = await pixelColor(restoredPreviewCanvas, spaceOriginX, 0)
  expect(restoredPixel).toBe(afterPaint)
})
