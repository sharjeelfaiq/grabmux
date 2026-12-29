import { Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'

/** A right click in a field or on marked words. It offers only what is possible there. */
export function offerTextMenu(window: BrowserWindow): void {
  window.webContents.on(
    'context-menu',
    (_event, { isEditable, selectionText, editFlags, x, y }) => {
      const { canCut, canCopy, canPaste, canSelectAll } = editFlags
      const lines: (MenuItemConstructorOptions | false)[] = isEditable
        ? [
            canCut && { role: 'cut', label: 'Cut' },
            canCopy && { role: 'copy', label: 'Copy' },
            canPaste && { role: 'paste', label: 'Paste' },
            canSelectAll && { role: 'selectAll', label: 'Select all' },
          ]
        : [selectionText.trim() !== '' && canCopy && { role: 'copy', label: 'Copy' }]
      const possible = lines.filter((line) => line !== false)
      if (possible.length > 0) Menu.buildFromTemplate(possible).popup({ window, x, y })
    },
  )
}
