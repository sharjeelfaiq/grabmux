import { appendFileSync } from 'node:fs'
import { test } from '@playwright/test'

test('measure', async ({ browser }) => {
  const phone = await browser.newContext({
    viewport: { width: 412, height: 823 },
    deviceScaleFactor: 1.75,
    isMobile: true,
    hasTouch: true,
  })
  const page = await phone.newPage()
  const tools = await phone.newCDPSession(page)
  await tools.send('Network.enable')
  await tools.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  })
  await tools.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.goto('/')
  const all = await page.evaluate(async () => {
    await document.fonts.ready
    const found: string[] = []
    new PerformanceObserver((list) => {
      for (const one of list.getEntries() as (PerformanceEntry & {
        element?: Element
        loadTime: number
        size: number
      })[])
        found.push(
          `${Math.round(one.startTime)} ${one.element?.tagName}.${one.element?.className} load ${Math.round(one.loadTime)} size ${one.size}`,
        )
    }).observe({ type: 'largest-contentful-paint', buffered: true })
    let shift = 0
    new PerformanceObserver((list) => {
      for (const one of list.getEntries()) shift += (one as unknown as { value: number }).value
    }).observe({ type: 'layout-shift', buffered: true })
    await new Promise((resolve) => setTimeout(resolve, 500))
    const files = performance
      .getEntriesByType('resource')
      .map(
        (one) =>
          `${one.name.split('/').pop()}:${Math.round(one.startTime)}-${Math.round((one as PerformanceResourceTiming).responseEnd)}`,
      )
    return `${found.join(' | ')} || shift ${shift.toFixed(4)} ${files.join(' ')}`
  })
  appendFileSync('/tmp/measured.txt', `${process.env.KIND} ${all}\n`)
  await phone.close()
})
