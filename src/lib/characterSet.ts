// MVP Character Set: printable ASCII, fixed per CONTEXT.md (not user-configurable).
export const CHARACTER_SET_MIN = 32
export const CHARACTER_SET_MAX = 126

export function characterSetCodes(): number[] {
  const codes: number[] = []
  for (let code = CHARACTER_SET_MIN; code <= CHARACTER_SET_MAX; code++) codes.push(code)
  return codes
}

export function hexLabel(code: number): string {
  return `0x${code.toString(16).toUpperCase().padStart(2, '0')}`
}
