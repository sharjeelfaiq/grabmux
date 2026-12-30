/* global document, getComputedStyle, innerWidth, innerHeight */
// Runs in the page of the preview, and names words that are cut, squeezed or covered. pictures.cjs prints them.
;(() => {
  // Whatever does not take a touch counts too.
  const all = document.createElement('style')
  all.textContent = '* { pointer-events: auto !important }'
  document.head.append(all)
  const faults = new Set()
  const short = (one) => one.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)
  const nameOf = (one) =>
    one.closest('[aria-label]')?.getAttribute('aria-label')?.slice(0, 40) ??
    one.closest('[data-testid]')?.dataset.testid ??
    one.tagName
  const isScroller = (style) => /auto|scroll/.test(style.overflowY + style.overflowX)
  const texts = [...document.querySelectorAll('[dir]')].filter((one) => {
    const box = one.getBoundingClientRect()
    return one.textContent.trim() && !one.querySelector('[dir]') && box.width > 0 && box.height > 0
  })
  const seen = []
  const scrollerOf = (text) => {
    for (let one = text.parentElement; one; one = one.parentElement)
      if (isScroller(getComputedStyle(one)) && one.scrollHeight > one.clientHeight + 1) return one
    return null
  }
  /** What lies over words. The bar at the bottom may, because the page goes on below it. */
  const coverOf = (text, { left, right, top, bottom }) => {
    for (const x of [left + 2, (left + right) / 2, right - 2])
      for (const y of [top + 3, (top + bottom) / 2, bottom - 3]) {
        if (y < 0 || y > innerHeight) continue
        let one = document.elementFromPoint(x, y)
        if (!one || text.contains(one) || one.contains(text)) continue
        // The layer that shows a press lies above its own words.
        if (text.closest('[role],[tabindex]')?.contains(one)) continue
        while (one.parentElement && !one.parentElement.contains(text)) one = one.parentElement
        const { width, height } = one.getBoundingClientRect()
        if (width > innerWidth * 0.6 && height > innerHeight * 0.3) return 'page'
        // What moves goes on below what stays.
        if (scrollerOf(text) && !scrollerOf(text).contains(one)) return 'page'
        const isAbove = one.parentElement.clientHeight > innerHeight * 0.9
        if (isAbove && one.querySelectorAll('[dir]').length > 2) return 'page'
        if (one.querySelector('[role="tablist"]') || one.closest('[role="tablist"]')) return 'page'
        return `${nameOf(one)} (${short(one)})`
      }
    return null
  }
  for (const text of texts) {
    let isAway = false
    for (let one = text; one; one = one.parentElement) {
      const style = getComputedStyle(one)
      if (Number(style.opacity) === 0 || style.visibility === 'hidden') isAway = true
    }
    if (isAway) continue
    const range = document.createRange()
    range.selectNodeContents(text)
    const lines = [...range.getClientRects()].filter(({ width }) => width > 0)
    if (lines.length === 0) continue
    const box = {
      left: Math.min(...lines.map(({ left }) => left)),
      right: Math.max(...lines.map(({ right }) => right)),
      top: Math.min(...lines.map(({ top }) => top)),
      bottom: Math.max(...lines.map(({ bottom }) => bottom)),
    }
    const own = text.getBoundingClientRect()
    const page = scrollerOf(text)?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight }
    if (own.top < page.top - 1 || own.bottom > page.bottom + 1) continue
    const words = text.textContent.trim().split(/[\s-]+/)
    const rows = new Set(lines.map(({ top }) => Math.round(top))).size
    const isClamped = /hidden|clip/.test(getComputedStyle(text).overflowY)
    if (!isClamped && rows > words.length) faults.add(`broken word: ${short(text)}`)
    if (isClamped && words.length === 1 && text.scrollWidth > text.clientWidth + 1)
      faults.add(`shortened word: ${short(text)}`)
    const isShort =
      text.scrollWidth > text.clientWidth + 1 || text.scrollHeight > text.clientHeight + 4
    if (isClamped && isShort && text.clientWidth < 90)
      faults.add(`narrow (${text.clientWidth}): ${short(text)}`)
    // Around it, something may cut it off.
    for (let one = text.parentElement; one; one = one.parentElement) {
      const style = getComputedStyle(one)
      const around = one.getBoundingClientRect()
      if (isScroller(style)) break
      if (!/hidden|clip/.test(style.overflowX + style.overflowY)) continue
      const shown = isClamped ? own : box
      if (shown.right > around.right + 1.5 || shown.left < around.left - 1.5)
        faults.add(`cut at the side: ${short(text)}`)
      if (shown.bottom > around.bottom + 3 || shown.top < around.top - 3)
        faults.add(`cut above or below: ${short(text)}`)
    }
    const shown = isClamped ? own : box
    if (shown.right > innerWidth + 1 || shown.left < -1)
      faults.add(`beside the page: ${short(text)}`)
    const cover = coverOf(text, shown)
    if (!cover) seen.push({ text, shown })
    else if (cover !== 'page') faults.add(`below ${cover}: ${short(text)}`)
  }
  for (const [index, one] of seen.entries())
    for (const other of seen.slice(index + 1)) {
      const width =
        Math.min(one.shown.right, other.shown.right) - Math.max(one.shown.left, other.shown.left)
      const height =
        Math.min(one.shown.bottom, other.shown.bottom) - Math.max(one.shown.top, other.shown.top)
      if (width > 3 && height > 4)
        faults.add(`over each other: ${short(one.text)} | ${short(other.text)}`)
    }
  const buttons = [
    ...document.querySelectorAll(
      '[role="button"],[role="radio"],[role="switch"],[role="tab"],[role="checkbox"],[role="combobox"]',
    ),
  ]
    .map((one) => ({ one, box: one.getBoundingClientRect() }))
    .filter(({ box }) => box.width > 0 && box.bottom > 0 && box.top < innerHeight)
  for (const { one, box } of buttons) {
    if (box.right > innerWidth + 1 || box.left < -1) {
      const scrolls = (() => {
        for (let up = one.parentElement; up; up = up.parentElement)
          if (/auto|scroll/.test(getComputedStyle(up).overflowX) && up.scrollWidth > up.clientWidth)
            return true
        return false
      })()
      if (!scrolls) faults.add(`button beside the page: ${nameOf(one)}`)
    }
  }
  all.remove()
  return [...faults]
})()
