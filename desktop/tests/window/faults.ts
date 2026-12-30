import type { Page } from '@playwright/test'

/**
 * What a page shows wrongly at the size that the window has: controls that something else covers or that are cut off
 * at the side, and a page that is wider than the window. What only has to be scrolled into view is no fault.
 */
export const findFaults = (page: Page) =>
  page.evaluate(() => {
    const CONTROLS = 'button, a[href], input, select, textarea, [role=slider], [tabindex="0"]'
    const faults: string[] = []
    const modal = [...document.querySelectorAll('dialog[open]')].at(-1)
    const menu = [...document.querySelectorAll('[popover]:popover-open')].at(-1)
    const top = menu ?? modal ?? document.body
    const nameOf = (one: Element) =>
      (one.getAttribute('aria-label') ?? one.textContent ?? '').trim().slice(0, 40) || one.tagName
    /** The part of it that no box around it hides, in the window. */
    const seen = (one: Element) => {
      const { left, right, top, bottom } = one.getBoundingClientRect()
      const box = { left, right, top, bottom }
      const cut = { side: false }
      for (let around = one.parentElement; around; around = around.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(around)
        const its = around.getBoundingClientRect()
        if (overflowX !== 'visible') {
          // A strip that scrolls sideways may hide some of its buttons.
          if (/hidden|clip/.test(overflowX) && (left < its.left - 1 || right > its.right + 1))
            cut.side = true
          box.left = Math.max(box.left, its.left)
          box.right = Math.min(box.right, its.right)
        }
        if (overflowY !== 'visible') {
          box.top = Math.max(box.top, its.top)
          box.bottom = Math.min(box.bottom, its.bottom)
        }
        if (getComputedStyle(around).position === 'fixed') break
      }
      box.bottom = Math.min(box.bottom, innerHeight)
      box.top = Math.max(box.top, 0)
      return { box, isCut: cut.side || box.left < -1 || box.right > innerWidth + 1 }
    }
    for (const control of top.querySelectorAll(CONTROLS)) {
      if (!control.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      if (menu && !menu.contains(control)) continue
      const { width, height } = control.getBoundingClientRect()
      // Only for screen readers.
      if (width < 4 || height < 4) continue
      const { box, isCut } = seen(control)
      if (isCut) faults.push(`cut off: ${nameOf(control)}`)
      const [wide, high] = [box.right - box.left, box.bottom - box.top]
      if (wide < 4 || high < 4) continue
      const label = control.closest('label')
      const points = [0.5, 0.15, 0.85].flatMap((x) => [0.5, 0.2, 0.8].map((y) => [x, y] as const))
      const hits = points.filter(([x, y]) => {
        const hit = document.elementFromPoint(box.left + x * wide, box.top + y * high)
        return hit && (control.contains(hit) || label?.contains(hit) || hit.contains(control))
      })
      if (hits.length < points.length) {
        const [x, y] = points.find((point) => !hits.includes(point))!
        const over = document.elementFromPoint(box.left + x * wide, box.top + y * high)
        // The switch of a line lies on the button that explains it.
        if (over?.closest('[role=switch]') || over?.querySelector('[role=switch]')) continue
        faults.push(`covered: ${nameOf(control)} by ${over ? nameOf(over) : 'nothing'}`)
      }
    }
    for (const box of [
      document.documentElement,
      ...document.querySelectorAll('main, dialog[open], dialog[open] > div'),
    ])
      if (box.scrollWidth > box.clientWidth + 1 && getComputedStyle(box).overflowX !== 'clip')
        faults.push(
          `wider than its place: ${nameOf(box)}, ${box.scrollWidth} in ${box.clientWidth}`,
        )
    return faults
  })
