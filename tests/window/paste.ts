import type { Page } from '@playwright/test'

export const linkField = (page: Page) => page.getByLabel('YouTube link')

/** Pastes the way Ctrl+V does, without touching the real clipboard. */
export async function pasteLink(page: Page, text: string): Promise<void> {
  await linkField(page).evaluate((input, text) => {
    input.focus()
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setValue.call(input, text)
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }))
  }, text)
}
