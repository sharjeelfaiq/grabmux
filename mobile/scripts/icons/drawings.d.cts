export const ICO_SIZES: number[]
export const PICTURES: Record<
  'icon.png' | 'icon-front.png' | 'icon-one-colour.png' | 'splash.png',
  [size: number, drawing: string]
>
export const SHORTCUTS: ('paste' | 'statuses' | 'downloading')[]
export function icoDrawing(size: number): string
export function shortcut(path: string): string
