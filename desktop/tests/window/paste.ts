import { expect, type Page } from '@playwright/test'

export const linkField = (page: Page) => page.getByLabel('Video link')

/** Pastes the way Ctrl+V does, without touching the real clipboard. */
export async function pasteLink(page: Page, text: string): Promise<void> {
  const paste = () =>
    linkField(page).evaluate((input, text) => {
      // The first download gives the page another form, with a new field in another place.
      if (!input.isConnected) return false
      input.focus()
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setValue.call(input, text)
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }))
      return true
    }, text)
  await expect.poll(paste).toBe(true)
}
