// PROTOTYPE, wipe me — fake data for the editor-layout prototype (issue #8).
// Row-bitmask encoding matches the Project File schema decided in issue #7:
// bit n (0-indexed from the left) = that row's pixel at column n.

export const GRID = { width: 8, height: 8 }

export const CHARACTER_SET = Array.from({ length: 126 - 32 + 1 }, (_, i) => 32 + i)

function artToRows(art: string[]): number[] {
  return art.map((rowStr) =>
    rowStr.split('').reduce((acc, ch, col) => (ch === '#' ? acc | (1 << col) : acc), 0),
  )
}

// Hand-drawn so the default preview text ("NANOGLYPH") looks like real letters
// instead of static. Everything else in the Character Set is procedural noise —
// this prototype is about layout, not typography.
const HAND_DRAWN: Record<string, string[]> = {
  ' ': [
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
    '........',
  ],
  N: [
    '#......#',
    '##.....#',
    '#.#....#',
    '#..#...#',
    '#...#..#',
    '#....#.#',
    '#.....##',
    '........',
  ],
  A: [
    '..####..',
    '.#....#.',
    '#......#',
    '#......#',
    '########',
    '#......#',
    '#......#',
    '........',
  ],
  O: [
    '.######.',
    '#......#',
    '#......#',
    '#......#',
    '#......#',
    '#......#',
    '.######.',
    '........',
  ],
  G: [
    '.######.',
    '#.......',
    '#..####.',
    '#......#',
    '#......#',
    '#......#',
    '.######.',
    '........',
  ],
  L: [
    '#.......',
    '#.......',
    '#.......',
    '#.......',
    '#.......',
    '#.......',
    '########',
    '........',
  ],
  Y: [
    '#......#',
    '.#....#.',
    '..#..#..',
    '...##...',
    '...#....',
    '...#....',
    '...#....',
    '........',
  ],
  P: [
    '######..',
    '#.....#.',
    '#.....#.',
    '######..',
    '#.......',
    '#.......',
    '#.......',
    '........',
  ],
  H: [
    '#......#',
    '#......#',
    '#......#',
    '########',
    '#......#',
    '#......#',
    '#......#',
    '........',
  ],
}

function proceduralRows(codePoint: number): number[] {
  return Array.from({ length: GRID.height }, (_, row) => (codePoint * 37 + row * 91) % 256)
}

export function createFakeGlyphs(): Record<number, number[]> {
  const glyphs: Record<number, number[]> = {}
  for (const cp of CHARACTER_SET) {
    const ch = String.fromCharCode(cp)
    glyphs[cp] = HAND_DRAWN[ch] ? artToRows(HAND_DRAWN[ch]) : proceduralRows(cp)
  }
  return glyphs
}

export const DEFAULT_PREVIEW_TEXT = 'NANOGLYPH'
export const DEFAULT_CODE_POINT = 'N'.charCodeAt(0)

export function glyphRows(glyphs: Record<number, number[]>, codePoint: number): number[] {
  return glyphs[codePoint] ?? Array(GRID.height).fill(0)
}
