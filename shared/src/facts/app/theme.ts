import { z } from 'zod'

/** 'system' follows the light or dark setting of Windows. */
export const themeSchema = z.enum(['system', 'light', 'dark'])
export type Theme = z.infer<typeof themeSchema>
export const DEFAULT_THEME: Theme = 'system'
