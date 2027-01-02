import { useEffect } from 'react'
import { pageAbove, useAppStore } from '@shared/ui/app/app-store'
import { leaveStep } from '@/features/watch/whole-screen'

const last = <E extends Element>(selector: string) =>
  [...document.querySelectorAll<E>(selector)].at(-1)

/** What was typed into forms and not sent. Everything else that is typed counts at once. */
const typed = new Map<HTMLInputElement, string>()

/** The field in this layer whose text would be lost. */
function unsent(layer: Element): HTMLInputElement | undefined {
  for (const [field, before] of typed) {
    if (!field.isConnected) typed.delete(field)
    else if (layer.contains(field) && field.value !== '' && field.value !== before) return field
  }
  return undefined
}

/** One step back, as the Back button that is in view, or Escape. Answers whether there was one. */
function goBack(): boolean {
  const menu = last<HTMLElement>('[popover=auto]:popover-open')
  if (menu) {
    const back = menu.querySelector<HTMLElement>('[data-back]')
    if (back) back.click()
    else menu.hidePopover()
    return true
  }
  const dialog =
    document.activeElement?.closest('dialog') ?? last<HTMLDialogElement>('dialog:modal')
  const { page, openPage } = useAppStore.getState()
  if (!dialog && page === 'home') return false
  const field = unsent(dialog ?? document.body)
  if (field) field.focus()
  else if (dialog) dialog.requestClose()
  else if (page === 'watch') leaveStep()
  else openPage(pageAbove(page))
  return true
}

/** The back button of a mouse, Alt with the left arrow, and the key for it that some keyboards have. */
export function useGoBack(): void {
  useEffect(() => {
    const ends = new AbortController()
    const { signal } = ends
    const press = (event: KeyboardEvent) => {
      const { key, altKey, ctrlKey, shiftKey, metaKey, repeat, defaultPrevented } = event
      const isArrow = key === 'ArrowLeft' && altKey && !ctrlKey && !shiftKey && !metaKey
      if (defaultPrevented || !(isArrow || key === 'BrowserBack')) return
      event.preventDefault()
      if (!repeat) goBack()
    }
    const letGo = (event: MouseEvent) => {
      if (event.button !== 3) return
      event.preventDefault()
      goBack()
    }
    const arrive = ({ target }: Event) => {
      const isInForm = target instanceof HTMLInputElement && target.form !== null
      if (isInForm && !typed.has(target)) typed.set(target, target.value)
    }
    const send = ({ target }: Event) => {
      for (const field of typed.keys()) if (field.form === target) typed.delete(field)
    }
    window.addEventListener('keydown', press, { signal })
    window.addEventListener('mouseup', letGo, { signal })
    window.addEventListener('focusin', arrive, { signal })
    window.addEventListener('submit', send, { signal, capture: true })
    return () => ends.abort()
  }, [])
}
