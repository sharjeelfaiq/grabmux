/** What a menu can have, in the order of every menu. A screen reader says the names. */
export const MENU_GROUPS = ['Open and share', 'Change', 'Remove', 'Delete'] as const

export type MenuGroupName = (typeof MENU_GROUPS)[number]
