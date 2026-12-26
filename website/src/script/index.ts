import { deviceOf, openInApp } from './open-in-app'

/** The only script of the home page. It belongs to the field in components/open-field.tsx. */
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
