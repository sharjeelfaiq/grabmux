/**
 * The script of the docs: the search in the side bar, Copy, and the mark at the heading in view.
 * Everything else works without it. Nothing that is typed leaves the browser.
 */
const all = <T extends Element>(selector: string, inside: ParentNode = document) => [
  ...inside.querySelectorAll<T>(selector),
]

// ---- Search

const box = document.querySelector<HTMLElement>('.find')
const field = box?.querySelector('input')
const none = document.querySelector<HTMLElement>('.none')
const links = all<HTMLAnchorElement>('.menu a[data-words]')
/** The address of the form stands in the page already, in the footer. */
const form = document.querySelector<HTMLAnchorElement>('a[data-form]')

/** Letters without accents and capitals, so that "Café" finds "cafe". */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** A link fits when each word that was typed is in its name or in the other words for it. */
export const fits = (typed: string, words: string) =>
  plain(typed)
    .split(/\s+/)
    .every((word) => plain(words).includes(word))

function search() {
  if (!field || !none) return
  const typed = field.value.trim()
  for (const link of links) {
    const isFound = fits(typed, `${link.textContent} ${link.dataset.words}`)
    link.parentElement!.hidden = !isFound
  }
  for (const group of all<HTMLElement>('.menu .group'))
    group.hidden = !group.querySelector('li:not([hidden])')
  const found = links.filter((link) => !link.parentElement!.hidden).length
  none.classList.toggle('is-shown', typed !== '' && found === 0)
  none.textContent =
    typed === '' ? '' : found === 0 ? 'Nothing found. Try another word, or ' : `${found} found`
  if (typed !== '' && found === 0 && form) {
    const ask = document.createElement('a')
    ask.href = form.href
    ask.textContent = 'tell us what is missing'
    none.append(ask, '.')
  }
}

if (box && field) {
  box.hidden = false
  field.addEventListener('input', search)
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') links.find((link) => !link.parentElement!.hidden)?.click()
    if (event.key === 'Escape' && field.value !== '') {
      event.preventDefault()
      field.value = ''
      search()
    }
  })
  addEventListener('keydown', (event) => {
    const isTyping = event.target instanceof Element && event.target.closest('input, textarea')
    if (event.key !== '/' || isTyping || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    const menu = document.getElementById('all-guides')
    // On a phone the side bar is folded, and with a keyboard this opens it.
    if (menu && !field.checkVisibility()) menu.showPopover()
    field.focus()
  })
  // The line on the first page of the docs says "Find a guide", so it leads into the field. A phone shows
  // its keyboard only when that happens at once.
  document.querySelector('.to-find')?.addEventListener('click', (event) => {
    const menu = document.getElementById('all-guides')
    if (!menu || menu.matches(':popover-open')) return
    event.preventDefault()
    menu.showPopover()
    field.focus()
  })
}

// The page that is open stays in view in a long side bar.
const menu = document.querySelector<HTMLElement>('.menu')
const here = document.querySelector<HTMLElement>('.menu [aria-current]')
if (menu && here) {
  const show = () => {
    menu.scrollTop = here.offsetTop - menu.clientHeight / 2
  }
  show()
  menu.addEventListener('toggle', show)
  // A tablet that is turned has the side bar beside the text again.
  matchMedia('(min-width: 840px)').addEventListener('change', () => menu.togglePopover(false))
}

// ---- Copy

for (const block of all<HTMLElement>('.code')) {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = 'Copy'
  button.setAttribute('aria-live', 'polite')
  let back: ReturnType<typeof setTimeout> | undefined
  button.addEventListener('click', () => {
    void navigator.clipboard
      .writeText(block.querySelector('code')!.textContent)
      .then(
        () => 'Copied',
        () => 'Not copied',
      )
      .then((answer) => {
        button.textContent = answer
        clearTimeout(back)
        back = setTimeout(() => (button.textContent = 'Copy'), 1800)
      })
  })
  block.append(button)
}

// ---- The heading in view

const list = document.querySelector<HTMLElement>('.toc')
const places = all<HTMLAnchorElement>('.toc a')
const headings = places.map((link) =>
  document.getElementById(decodeURIComponent(link.hash.slice(1))),
)
if (list) {
  let isAsked = false
  let before = 0
  const mark = () => {
    isAsked = false
    // A link puts its heading higher than this, and the one after it stays below, also in a short part.
    let now = headings.findLastIndex(
      (heading) => heading !== null && heading.getBoundingClientRect().top < 110,
    )
    // The last ones cannot get that high. If a link led to one, it is that one.
    const isAtEnd = innerHeight + scrollY > document.documentElement.scrollHeight - 200
    const asked = places.findIndex((link) => link.hash === location.hash)
    if (isAtEnd && asked >= now) now = asked
    else if (isAtEnd && now >= 0) now = headings.length - 1
    now = Math.max(0, now)
    for (const [place, link] of places.entries()) {
      if (place === now) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    }
    // In a low window, a long list moves along, but never away from who is in it with the keyboard.
    if (now !== before && !list.contains(document.activeElement))
      list.scrollTop = places[now]!.offsetTop - list.clientHeight / 2
    before = now
  }
  addEventListener(
    'scroll',
    () => {
      if (!isAsked) requestAnimationFrame(mark)
      isAsked = true
    },
    { passive: true },
  )
  addEventListener('hashchange', mark)
  mark()
}
