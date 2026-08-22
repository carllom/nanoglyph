import { test, expect } from '@playwright/test'
import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs/promises'

test('exporting then importing a Project File reproduces the same Font Project', async ({
  page,
}) => {
  await page.goto('/')

  // Create a small project and paint a distinctive pixel so the round trip
  // has something non-default to verify.
  await page.getByTestId('project-name-input').fill('Round Trip Font')
  await page.getByTestId('grid-preset-custom').click()
  await page.getByTestId('custom-width-input').fill('5')
  await page.getByTestId('custom-height-input').fill('7')
  await page.locator('form').getByRole('button', { name: 'Create Project' }).click()

  await expect(page.locator('.glyph-canvas')).toBeVisible()
  await page.locator('.glyph-canvas [data-testid="pixel"]').first().click()

  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('export-project-button').click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('Round-Trip-Font.nanoglyph.json')

  const savedPath = path.join(
    await fs.mkdtemp(path.join(os.tmpdir(), 'nanoglyph-e2e-')),
    'export.json',
  )
  await download.saveAs(savedPath)
  const exportedText = await fs.readFile(savedPath, 'utf-8')

  // Reload to a fresh, empty app state, then import the file back in. The
  // autosave this project triggered on the pixel edit above debounces for
  // only 500ms, which the export round trip above may already have outrun —
  // so the autosave has to be cleared explicitly rather than relying on the
  // reload racing ahead of it.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase('nanoglyph')
        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error as Error)
        request.onblocked = () => resolve()
      }),
  )
  await page.reload()
  await expect(page.getByTestId('project-name-input')).toBeVisible()

  const fileChooserPromise = page.waitForEvent('filechooser')
  await page.getByTestId('import-project-button').click()
  const fileChooser = await fileChooserPromise
  await fileChooser.setFiles(savedPath)

  await expect(page.locator('.glyph-canvas')).toBeVisible()
  await expect(page.locator('.glyph-canvas [data-testid="pixel"]')).toHaveCount(5 * 7)

  const downloadPromise2 = page.waitForEvent('download')
  await page.getByTestId('export-project-button').click()
  const download2 = await downloadPromise2
  const savedPath2 = path.join(path.dirname(savedPath), 'export-2.json')
  await download2.saveAs(savedPath2)
  const reExportedText = await fs.readFile(savedPath2, 'utf-8')

  expect(reExportedText).toBe(exportedText)
})
