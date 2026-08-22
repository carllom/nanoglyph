import { test, expect, type Page, type Locator } from '@playwright/test'

// Presses Tab (from wherever focus currently is) until `locator` becomes
// `document.activeElement`, proving it's reachable in the natural tab order
// -- not just that it *can* receive focus via `.focus()`. The Glyph Set
// sidebar alone contributes ~95 tab stops (one per character), so the
// default budget is generous rather than tuned per-call. Every call in this
// test moves forward only: Tab can leave the page once it runs past the
// last focusable element, so view transitions are done via a real keyboard
// action (Enter on a nav button) that resets the tab order from the top,
// rather than by tabbing backward.
async function tabTo(page: Page, locator: Locator, maxPresses = 150): Promise<void> {
  for (let attempt = 0; attempt <= maxPresses; attempt++) {
    const isFocused = await locator.evaluate((el) => el === document.activeElement)
    if (isFocused) return
    if (attempt === maxPresses) {
      throw new Error('Element was not reachable via Tab within the expected number of presses')
    }
    await page.keyboard.press('Tab')
  }
}

test.setTimeout(60_000)

test('all UI chrome -- buttons, inputs, navigation, project list -- is reachable and operable via keyboard alone (Canvas exempted)', async ({
  page,
}) => {
  await page.goto('/')

  // Project creation form: name input, a preset button, the custom-size
  // inputs it reveals, and the submit button -- all via Tab, typing, and
  // Enter (never a mouse click).
  await tabTo(page, page.getByTestId('project-name-input'))
  await page.keyboard.type('Keyboard Font')

  await tabTo(page, page.getByTestId('grid-preset-custom'))
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('grid-preset-custom')).toHaveClass(/selected/)

  // Backspace rather than a select-all shortcut to clear the existing
  // single-digit default ("8"): select-all's keybinding differs by platform
  // (Control+A vs. Cmd+A on macOS), and the default value is short enough
  // that clearing it digit-by-digit needs no such shortcut.
  await tabTo(page, page.getByTestId('custom-width-input'))
  await page.keyboard.press('End')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('6')
  await tabTo(page, page.getByTestId('custom-height-input'))
  await page.keyboard.press('End')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('6')

  await tabTo(page, page.getByTestId('create-project-submit'))
  await page.keyboard.press('Enter')

  await expect(page.locator('.glyph-canvas')).toBeVisible()
  await expect(page.locator('.glyph-canvas [data-testid="pixel"]')).toHaveCount(6 * 6)

  // Editor header: Back to projects is reachable and, activated via Enter,
  // actually navigates -- back on the project list now.
  await tabTo(page, page.getByTestId('back-to-projects'))
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('continue-editing')).toBeVisible()

  // Project list chrome, in DOM/tab order: the saved-project table's open
  // button, New Project, the file controls, then whichever of "Continue
  // editing" / the creation form is showing.
  await tabTo(page, page.getByTestId('project-table-open').filter({ hasText: 'Keyboard Font' }))

  await tabTo(page, page.getByTestId('new-project-button'))
  await page.keyboard.press(' ')
  await expect(page.getByTestId('project-name-input')).toBeVisible()

  await tabTo(page, page.getByTestId('export-project-button'))

  // Reachability only here (not activation): triggering the native file
  // picker from a keyboard-synthesized click is flaky under headless
  // Chromium, and mouse-driven activation of this same button is already
  // covered end-to-end by projectFileExportImport.spec.ts.
  await tabTo(page, page.getByTestId('import-project-button'))

  await tabTo(page, page.getByTestId('cancel-new-project'))
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('continue-editing')).toBeVisible()

  await tabTo(page, page.getByTestId('continue-editing'))
  await page.keyboard.press('Enter')
  await expect(page.locator('.glyph-canvas')).toBeVisible()

  // Fresh editor mount: file controls, the Glyph Set sidebar (one real
  // button per character), the canvas's own Previous/Next chrome (not the
  // pixel-painting Canvas itself, which is exempted), and the preview panel.
  await tabTo(page, page.getByTestId('export-project-button'))
  const downloadPromise = page.waitForEvent('download')
  await page.keyboard.press('Enter')
  await downloadPromise

  const secondGlyphTile = page.getByTestId('glyph-tile').nth(1)
  await tabTo(page, secondGlyphTile)
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('current-glyph-label')).toContainText('0x21')

  const nextGlyphButton = page.getByRole('button', { name: 'Next glyph' })
  await tabTo(page, nextGlyphButton)
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('current-glyph-label')).toContainText('0x22')

  // Undo/Redo are chrome too, just disabled (and so out of tab order, by
  // design) until there's history -- one mouse click on the exempted Canvas
  // creates that history, then Undo/Redo are driven via keyboard like
  // everything else.
  const paintedPixel = page.locator('.glyph-canvas [data-testid="pixel"][data-row="0"][data-col="0"]')
  await paintedPixel.click()
  await expect(paintedPixel).toHaveClass(/pixel--on/)

  await tabTo(page, page.getByTestId('undo-button'))
  await page.keyboard.press('Enter')
  await expect(paintedPixel).not.toHaveClass(/pixel--on/)

  // Undoing empties the history, which disables the Undo button out from
  // under its own focus -- browsers reset focus to <body> when a focused
  // control becomes disabled, so this next tabTo sweeps from the very top
  // of the document rather than one short hop. That's exactly the class of
  // scenario the generous default maxPresses budget exists for.
  await tabTo(page, page.getByTestId('redo-button'))
  await page.keyboard.press('Enter')
  await expect(paintedPixel).toHaveClass(/pixel--on/)

  const previewTextInput = page.getByTestId('preview-text-input')
  await tabTo(page, previewTextInput)
  const previewTextBefore = await previewTextInput.inputValue()
  await page.keyboard.press('End')
  await page.keyboard.type('!')
  await expect(previewTextInput).toHaveValue(previewTextBefore + '!')

  await tabTo(page, page.getByTestId('preview-spacing-input'))
})
