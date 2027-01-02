/** What a menu can have, in the order of every menu. A screen reader says the names. */
export const MENU_GROUPS = ['Open and share', 'Change', 'Remove', 'Delete'] as const

export type MenuGroupName = (typeof MENU_GROUPS)[number]

/** A second level behind one line of a menu, in the same place. There is never a third one. */
export interface MenuStep {
  name: string
  group: MenuGroupName
  lines: readonly { name: string; run: () => void }[]
}
