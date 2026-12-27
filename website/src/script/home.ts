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

form?.addEventListener('submit', (event) => {
  event.preventDefault()
  if (!field || !answer) return
  const { opens, message, isProblem } = openInApp({
    text: field.value,
    device: deviceOf(navigator.userAgent),
    systems: form.dataset.openInApp ?? '',
  })
  answer.textContent = message
  field.setAttribute('aria-invalid', String(isProblem))
  if (isProblem) field.focus()
  if (opens) location.href = opens
})
