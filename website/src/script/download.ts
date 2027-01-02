/**
 * The script of the download page. A press on one of the two buttons opens the next steps below it, in the
 * words of the row that explains them further down. The file comes as without it, and nothing is sent or kept.
 */
for (const button of document.querySelectorAll<HTMLAnchorElement>('a[data-steps]')) {
  const next = document.createElement('div')
  next.className = 'next-steps'
  // It is there from the beginning, because a screen reader says only what changes in it.
  next.innerHTML = '<p role="status"></p>'
  button.after(next)
  const show = () => {
    const steps = document.querySelector(`#${button.dataset.steps} ol`)!.cloneNode(true) as Element
    // Whoever pressed it on the phone is past this one.
    if (/Android/i.test(navigator.userAgent)) steps.querySelector('[data-on-pc]')?.remove()
    next.querySelector('p')!.textContent =
      'Your browser is getting the file. The next steps are below.'
    next.append(steps)
    next.classList.add('is-open')
  }
  button.addEventListener('click', show, { once: true })
}
