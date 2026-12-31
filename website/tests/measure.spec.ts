import { appendFileSync } from 'node:fs'
import { test } from '@playwright/test'

test('measure', async ({ page, browserName }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto('/')
  const all = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.querySelectorAll('body *')]
      .map((one) => ({ one, box: one.getBoundingClientRect() }))
      .filter(({ box }) => box.right > 320.5 && box.width > 0)
      .map(
        ({ one, box }) =>
          `${one.tagName}.${one.getAttribute('class') ?? ''}#${one.id} ${box.left.toFixed(1)}-${box.right.toFixed(1)} ${one.children.length ? '' : (one.textContent ?? '').slice(0, 60)}`,
      )
  })
  const wide = await page.evaluate(() => document.documentElement.scrollWidth)
  appendFileSync('/tmp/measured.txt', `== ${browserName} ${wide}\n${all.join('\n')}\n`)
})
