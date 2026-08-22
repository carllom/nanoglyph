import { onMounted, watchEffect } from 'vue'
import { useFontProjectStore } from '@/stores/fontProject'
import { encodeProjectFile } from '@/lib/projectFile'
import { loadAutosavedProject } from './autosave'
import { saveRecord } from './db'

const AUTOSAVE_DEBOUNCE_MS = 500

// Wires the Font Project store to IndexedDB: restores the last autosave (if
// any) on mount, then keeps saving as the user edits. Call once, from the
// app root, so it runs for the lifetime of the app regardless of which view
// is showing.
export function useAutosave(): void {
  const fontProject = useFontProjectStore()
  let saveTimeout: ReturnType<typeof setTimeout> | undefined

  onMounted(async () => {
    let restored
    try {
      restored = await loadAutosavedProject()
    } catch (error) {
      console.error('Failed to load autosaved Font Project:', error)
      return
    }
    // The IndexedDB read is async, so the user (or an automated flow) may
    // have already created a project of their own while it was in flight —
    // don't clobber that with a stale autosave arriving late.
    if (restored && !fontProject.hasProject) fontProject.restoreProject(restored)
  })

  watchEffect(() => {
    if (!fontProject.hasProject) return

    // Encoding here (rather than inside the debounced callback) is what
    // makes this effect re-run on a pixel edit anywhere in the Glyph Set:
    // it reads every glyph's bitmap contents, not just the Map reference,
    // so Vue's reactivity tracks the actual mutated array indices. Reading
    // that state via the store's `projectState` getter still preserves
    // this: the getter's own reactive read of `glyphSet` happens inside its
    // computed's effect, but the deep per-glyph reads below happen here,
    // back under this watchEffect's effect, once the computed has returned.
    const encoded = encodeProjectFile(fontProject.projectState)

    clearTimeout(saveTimeout)
    saveTimeout = setTimeout(() => {
      saveRecord(encoded).catch((error: unknown) => {
        console.error('Autosave failed:', error)
      })
    }, AUTOSAVE_DEBOUNCE_MS)
  })
}
