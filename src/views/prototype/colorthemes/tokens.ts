// PROTOTYPE, wipe me — color palette options for issue #9, applied to the
// layout already locked in issue #8. Each theme is a flat set of CSS custom
// properties consumed by EditorShell.vue and PixelGrid.vue.

export interface ColorTheme {
  key: string
  label: string
  vars: Record<string, string>
}

export const THEMES: ColorTheme[] = [
  {
    key: 'A',
    label: 'Neutral Studio',
    vars: {
      '--bg-app': '#f5f5f5',
      '--bg-header': '#222222',
      '--text-header': '#ffffff',
      '--bg-chip': '#444444',
      '--bg-panel': '#ffffff',
      '--border-panel': '#dddddd',
      '--text-primary': '#333333',
      '--text-muted': '#888888',
      '--accent': '#2563eb',
      '--accent-bg': '#eaf1fd',
      '--tile-line': '#bbbbbb',
      '--canvas-line': '#333333',
      '--pixel-on': '#111111',
      '--pixel-off': '#ffffff',
    },
  },
  {
    key: 'B',
    label: 'Terminal Mono',
    vars: {
      '--bg-app': '#14181a',
      '--bg-header': '#0b0d0e',
      '--text-header': '#9fe6b0',
      '--bg-chip': '#1f2a22',
      '--bg-panel': '#1a1f21',
      '--border-panel': '#2c3436',
      '--text-primary': '#d7ffe0',
      '--text-muted': '#6f8c78',
      '--accent': '#35e07a',
      '--accent-bg': '#16241a',
      '--tile-line': '#3a4a3f',
      '--canvas-line': '#35e07a',
      '--pixel-on': '#35e07a',
      '--pixel-off': '#0e1210',
    },
  },
  {
    key: 'C',
    label: 'Warm Maker',
    vars: {
      '--bg-app': '#faf6ef',
      '--bg-header': '#2b2118',
      '--text-header': '#ffe9c7',
      '--bg-chip': '#4a3b29',
      '--bg-panel': '#fffaf2',
      '--border-panel': '#e8dcc8',
      '--text-primary': '#3a2f22',
      '--text-muted': '#9c8a72',
      '--accent': '#d97a2b',
      '--accent-bg': '#fbe8d3',
      '--tile-line': '#d8c8ac',
      '--canvas-line': '#3a2f22',
      '--pixel-on': '#3a2f22',
      '--pixel-off': '#fffaf2',
    },
  },
]
