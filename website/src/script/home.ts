import { deviceOf, openInApp } from './open-in-app'
import { startStory } from './story'

/** The script of the start page: the scene, the phone in the three steps, and the field for a link. */
startStory()

const phone = document.querySelector<HTMLInputElement>('#app-phone')
if (phone && matchMedia('(max-width: 899px)').matches) phone.checked = true

// It belongs to components/open-field.tsx.
const form = document.querySelector<HTMLFormElement>('form[data-open-in-app]')
const field = form?.querySelector('input')
const answer = form?.querySelector('[role=status]')
const hint = form?.querySelector<HTMLElement>('#open-hint')
const button = form?.querySelector('button')

/** For so long the button says that something happens. Nobody tells the page whether the app has opened. */
const OPENING_MS = 2000
const words = button?.textContent ?? ''
/** The link that was handed over last, as long as the button says so. */
let opening: string | undefined
let end: ReturnType<typeof setTimeout> | undefined

function sayOpening(link?: string) {
  if (!button) return
  clearTimeout(end)
  // It stays as wide as it was, so nothing beside it moves.
  if (link && !opening) button.style.width = `${button.getBoundingClientRect().width}px`
  if (!link) button.style.width = ''
  button.textContent = link ? 'Opening' : words
  opening = link
  if (link) end = setTimeout(sayOpening, OPENING_MS)
}

form?.addEventListener('submit', (event) => {
  event.preventDefault()
  if (!field || !answer || !hint || field.value === opening) return
  const { opens, message, isProblem } = openInApp({
    text: field.value,
    device: deviceOf(navigator.userAgent),
    systems: form.dataset.openInApp ?? '',
  })
  answer.textContent = message
  field.setAttribute('aria-invalid', String(isProblem))
  // What is wrong stands in place of the help.
  hint.hidden = isProblem
  field.setAttribute('aria-describedby', isProblem ? 'open-answer' : 'open-answer open-hint')
  if (isProblem) field.focus()
  sayOpening(opens && field.value)
  if (opens) location.href = opens
})
