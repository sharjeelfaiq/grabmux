/**
 * Asks once whether visits may be counted. Before "Allow", this loads nothing from Google, sets no
 * cookie and sends nothing. docs/website.md says what is counted after it.
 */
import { siteOf, whereFrom } from './visit-facts'

declare const VISITS: { id: string; origin: string }
declare global {
  interface Window {
    dataLayer?: unknown[]
    [disabled: `ga-disable-${string}`]: boolean
  }
  interface Navigator {
    globalPrivacyControl?: boolean
  }
}

type Answer = 'yes' | 'no'
const KEY = 'count-visits'
const HALF_A_YEAR = 180 * 24 * 60 * 60

let isCounting = false
let question: HTMLElement | null = null
/** The pages leave this much free at the bottom, see app.css and home.css. */
const height = new ResizeObserver(([entry]) => {
  const { style } = document.documentElement
  style.setProperty('--asked', `${entry!.borderBoxSize[0]!.blockSize}px`)
})

/** Google's script wants the arguments object itself, and does not understand a list. */
function tell(...facts: unknown[]): void
function tell() {
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer?.push(arguments)
}

function count() {
  if (isCounting) return
  isCounting = true
  window.dataLayer = []
  tell('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
  tell('js', new Date())
  const page = document.querySelector<HTMLLinkElement>('link[rel=canonical]')!.href
  tell('set', {
    // The address that the page itself names. What someone typed or added to it is never in there.
    page_location: page + whereFrom(location.search),
    page_referrer: siteOf(document.referrer),
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  })
  tell('config', VISITS.id, {
    cookie_domain: 'none',
    cookie_expires: HALF_A_YEAR,
    cookie_flags: 'SameSite=Lax;Secure',
  })
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${VISITS.id}`
  document.head.append(script)
}

function removeCookies() {
  for (const cookie of document.cookie.split('; ')) {
    const name = cookie.split('=', 1)[0]!
    if (name.startsWith('_ga')) document.cookie = `${name}=; path=/; max-age=0`
  }
}

/** The page opens again, because a script that runs cannot be taken out. */
function stop() {
  window[`ga-disable-${VISITS.id}`] = true
  removeCookies()
  location.reload()
}

function follow(answer: Answer) {
  close()
  if (answer === 'yes') count()
  else if (isCounting) stop()
}

const BUTTON =
  'min-w-[7.75rem] rounded-md border-2 border-input px-5 py-2 font-semibold hover:bg-muted'
const TEXTS = {
  question: `<strong class="block font-semibold">May this website count your visits?</strong>
    Google Analytics would do it, with cookies. It shows which pages are read, where visitors come
    from and how many press a download. <a href="/privacy#visits" class="text-link">What is counted</a>`,
  refused: `<strong class="block font-semibold">Your visits are not counted.</strong>
    Your browser asks for that with Global Privacy Control, and this website follows it.`,
}

function close() {
  height.disconnect()
  question?.remove()
  question = null
  document.documentElement.style.removeProperty('--asked')
}

/** At the bottom of the window. The page ends above it, so it covers nothing for good. */
function ask(before: Answer | null, isRefused: boolean, whenDone?: () => void) {
  close()
  question = document.createElement('section')
  question.setAttribute('aria-label', 'Counting visits')
  // Not quite solid: without a graphics card, Chromium otherwise leaves out as much at the top of the scene.
  question.className =
    'fixed inset-x-0 bottom-0 z-10 border-t border-border bg-background/98 print:hidden'
  const buttons: [string, Answer | null][] = isRefused
    ? [['Close', null]]
    : [
        ['Allow', 'yes'],
        ['No thanks', 'no'],
      ]
  question.innerHTML = `<div class="wide flex flex-wrap items-center justify-between gap-x-10 gap-y-3 py-4 text-[15px] leading-snug">
    <p class="max-w-[72ch] flex-[1_1_18rem]">${isRefused ? TEXTS.refused : TEXTS.question}</p>
    <div class="flex gap-2">${buttons.map(([name]) => `<button type="button" class="${BUTTON}">${name}</button>`).join('')}</div>
  </div>`
  if (before && !isRefused) {
    const said = document.createElement('span')
    said.className = 'mt-1 block'
    said.textContent = `Your answer until now: ${before === 'yes' ? 'Allow' : 'No thanks'}.`
    question.querySelector('p')!.append(said)
  }
  question.querySelectorAll('button').forEach((button, place) =>
    button.addEventListener('click', () => {
      const answer = buttons[place]![1]
      if (answer) {
        localStorage.setItem(KEY, answer)
        follow(answer)
      } else close()
      whenDone?.()
    }),
  )
  document.body.append(question)
  height.observe(question)
  if (whenDone) question.querySelector('button')!.focus()
}

function addChoice(isRefused: boolean) {
  const item = document.createElement('li')
  item.innerHTML =
    '<button type="button" class="cursor-pointer py-1 text-link">Cookie choice</button>'
  const button = item.querySelector('button')!
  button.addEventListener('click', () => ask(read(), isRefused, () => button.focus()))
  document.querySelector('.turn-page > footer ul')?.append(item)
}

function read(): Answer | null {
  const answer = localStorage.getItem(KEY)
  return answer === 'yes' || answer === 'no' ? answer : null
}

/** Without a place for the answer, nobody is asked and nothing is counted. */
function canKeepAnswer() {
  try {
    localStorage.getItem(KEY)
    return true
  } catch {
    return false
  }
}

// A copy of the page at another address counts nothing.
if (location.origin === VISITS.origin && canKeepAnswer()) {
  const isRefused = navigator.globalPrivacyControl === true
  const answer = isRefused ? 'no' : read()
  if (answer === 'yes') count()
  else removeCookies()
  if (!answer) ask(null, false)
  addChoice(isRefused)

  document.addEventListener('click', ({ target }) => {
    const link = target instanceof Element ? target.closest('a') : null
    const file = /\/releases\/download\/.+\.(exe|apk)$/.exec(link?.href ?? '')
    if (file) tell('event', file[1] === 'exe' ? 'download_windows' : 'download_android')
  })
  // Firefox leaves something that is only partly under the question where it is.
  document.addEventListener('focusin', ({ target }) =>
    requestAnimationFrame(() => {
      if (!question || !(target instanceof Element) || question.contains(target)) return
      const { top, bottom } = target.getBoundingClientRect()
      const covered = bottom + 8 - question.getBoundingClientRect().top
      // Not for what is higher than the window, like the whole content after "Skip to the content".
      if (covered > 0 && covered < top) scrollBy(0, covered)
    }),
  )
  // The answer from another tab.
  window.addEventListener('storage', ({ key, newValue }) => {
    if (key === KEY && !isRefused) follow(newValue === 'yes' ? 'yes' : 'no')
  })
  // Going back can show a page as it was before the answer.
  window.addEventListener('pageshow', ({ persisted }) => {
    const now = persisted && !isRefused ? read() : null
    if (now) follow(now)
  })
}
