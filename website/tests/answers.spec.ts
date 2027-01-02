import { expect, test, type Locator } from '@playwright/test'

// What answers a press and a jump (GM-638): a darker ground, the place where one has landed, the switch PC and
// Phone, and "On this page".

const WIDTHS = [320, 1280]
const THEMES = ['light', 'dark'] as const
const PRESSED = {
  '/': [
    '.top .brand',
    '.main-button',
    '.switch label:has(:checked)',
    '.switch label:not(:has(:checked))',
  ]
    .concat(['.fold summary', '.end .btns .on-yellow', '.open button'])
    .concat(['.top nav a']),
  '/download': ['.top .todownload', '.offers .on-yellow'],
  '/docs/install-on-windows': ['.top nav a', '.top .todownload', '.code button', '.turn a']
    .concat(['.unfold', '.menu li a >> nth=0', '.menu li a[aria-current]'])
    .concat(['.on-this-page summary']),
  '/not-a-page': ['.main-button >> nth=0', '.main-button.is-second'],
}

/** The least contrast of the words in it with the ground behind them, and how light that ground is. */
const readingOf = (one: Locator) =>
  one.evaluate((element) => {
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const read = (colour: string) => {
      pen.clearRect(0, 0, 1, 1)
      pen.fillStyle = colour
      pen.fillRect(0, 0, 1, 1)
      return [...pen.getImageData(0, 0, 1, 1).data]
    }
    const light = (colour: string) => {
      const [r = 0, g = 0, b = 0] = read(colour)
        .map((part) => part / 255)
        .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const groundOf = (start: Element) => {
      let ground: Element | null = start
      while (ground && read(getComputedStyle(ground).backgroundColor)[3] !== 255)
        ground = ground.parentElement
      return light(getComputedStyle(ground ?? document.body).backgroundColor)
    }
    const contrasts = [element, ...element.querySelectorAll('*')]
      .filter((it) => [...it.childNodes].some((node) => node.nodeType === 3 && node.nodeValue))
      .filter((it) => it.checkVisibility())
      .map((it) => {
        const [low = 0, high = 0] = [light(getComputedStyle(it).color), groundOf(it)].sort(
          (a, b) => a - b,
        )
        return (high + 0.05) / (low + 0.05)
      })
    return { contrast: Math.min(...contrasts), ground: groundOf(element) }
  })

const boxOf = (one: Locator) =>
  one.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return [x, y, width, height]
  })

for (const width of WIDTHS) {
  for (const colorScheme of THEMES) {
    for (const [address, places] of Object.entries(PRESSED)) {
      test(`what is pressed on ${address} is darker, ${width} wide, ${colorScheme}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 })
        await page.emulateMedia({ reducedMotion: 'reduce', colorScheme })
        await page.goto(address)
        await page.evaluate(async () => {
          // A press that is let go of must not leave the page.
          for (const kind of ['click', 'dragstart', 'submit'])
            addEventListener(kind, (event) => event.preventDefault(), true)
          await document.fonts.ready
        })
        let pressed = 0
        for (const place of places) {
          const one = page.locator(place).first()
          if (!(await one.isVisible())) continue
          pressed++
          await one.hover()
          const box = await boxOf(one)
          const before = await readingOf(one)
          await page.mouse.down()
          const during = await readingOf(one)
          expect(during.contrast, place).toBeGreaterThanOrEqual(4.5)
          expect(await boxOf(one), place).toEqual(box)
          // The chosen side of the switch has its ground from the mark below it. On a dark page, what has no
          // ground of its own gets one, which is never darker than the page.
          if (/brand|on-this-page/.test(place) && colorScheme === 'dark')
            expect(during.ground, place).not.toBe(before.ground)
          else if (!place.includes('label:has(:checked)'))
            expect(during.ground, place).toBeLessThan(before.ground)
          await page.mouse.up()
          expect((await readingOf(one)).ground, place).toBe(before.ground)
        }
        expect(pressed).toBeGreaterThan(1)
      })
    }
  }
}

/** When the page stands still after a press, and the colours of the place in each picture until they are gone. */
const landingOf = (place: Locator) =>
  place.evaluate(
    (one) =>
      new Promise<{ arrived: number; pictures: { at: number; top: number; ground: string }[] }>(
        (done) => {
          const pictures: { at: number; top: number; ground: string }[] = []
          const look = () => {
            const ground = getComputedStyle(one).backgroundColor
            pictures.push({ at: performance.now(), top: scrollY, ground })
            if (performance.now() - pictures[0]!.at < 4000) return requestAnimationFrame(look)
            const end = pictures.at(-1)!.top
            done({ arrived: pictures.find(({ top }) => top === end)!.at, pictures })
          }
          addEventListener('click', () => requestAnimationFrame(look), { once: true })
        },
      ),
  )
const CHOSEN = { light: 'rgb(255, 231, 163)', dark: 'rgb(77, 61, 10)' }
const NOTHING = 'rgba(0, 0, 0, 0)'

for (const width of WIDTHS) {
  for (const colorScheme of THEMES) {
    for (const address of ['/reliability', '/privacy']) {
      test(`a heading on ${address} is marked until the page has glided to it, ${width} wide, ${colorScheme}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 })
        await page.emulateMedia({ colorScheme })
        await page.goto(address)
        const isAtSide = width >= 1200 && address === '/reliability'
        const list = page.locator(isAtSide ? '.toc' : '.on-this-page')
        if (!isAtSide) await list.locator('summary').click()
        const link = list.getByRole('link').last()
        const place = page.locator((await link.getAttribute('href'))!)
        await expect(place).toHaveCSS('background-color', NOTHING)
        const sizeOf = () =>
          place.evaluate((one: HTMLElement) => [one.offsetWidth, one.offsetHeight])
        const size = await sizeOf()
        const [{ arrived, pictures }] = await Promise.all([landingOf(place), link.click()])
        const before = pictures.filter(({ at }) => at <= arrived).slice(1)
        expect(before.length).toBeGreaterThan(4)
        // It has all of its colour until the page is there, and loses it after that.
        expect(new Set(before.map(({ ground }) => ground))).toEqual(new Set([CHOSEN[colorScheme]]))
        expect(new Set(pictures.map(({ ground }) => ground)).size).toBeGreaterThan(10)
        expect(pictures.at(-1)!.ground).toBe(NOTHING)
        await expect(place).toHaveCSS('box-shadow', 'none')
        expect(await sizeOf()).toEqual(size)
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      })
    }

    for (const address of [
      '/download#warning',
      '/download#android',
      '/download#android-install',
      '/privacy#visits',
      '/sites#youtube',
    ]) {
      test(`${address} can be read on its ground, ${width} wide, ${colorScheme}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 })
        await page.emulateMedia({ colorScheme })
        await page.goto(address)
        const place = page.locator(`[id="${address.split('#')[1]}"]`)
        // The privacy page has this row only while visits are counted.
        test.skip((await place.count()) === 0)
        await place.evaluate((one) => {
          for (const each of one.getAnimations()) {
            each.pause()
            each.currentTime = 0
          }
        })
        const ground = address.endsWith('#android') ? CHOSEN.light : CHOSEN[colorScheme]
        await expect(place).toHaveCSS('background-color', ground)
        expect((await readingOf(place)).contrast).toBeGreaterThanOrEqual(4.5)
      })
    }
  }

  test(`with less motion, a line stands beside the heading, ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const address of ['/reliability#older', '/download#warning', '/sites#youtube']) {
      await page.goto(address)
      const place = page.locator(`[id="${address.split('#')[1]}"]`)
      await expect(place).toHaveCSS('box-shadow', /-12px 0px 0px 0px/)
      await expect(place).toHaveCSS('background-color', NOTHING)
      expect(await place.evaluate((one) => one.getAnimations().length)).toBe(0)
      // The line is inside the window.
      expect((await boxOf(place))[0]).toBeGreaterThanOrEqual(12)
    }
  })

  test(`the mark of the switch glides to the chosen side, ${width} wide`, async ({ page }) => {
    // In a low window there is no scene, which takes most of the time without a graphics card.
    await page.setViewportSize({ width, height: 540 })
    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      await page.emulateMedia({ reducedMotion })
      await page.goto('/')
      const control = page.locator('.switch')
      await control.scrollIntoViewIfNeeded()
      /** How far the mark is from the left, in each picture after the press. */
      const wayOf = async (name: string) => {
        const way = control.evaluate(
          (one) =>
            new Promise<number[]>((done) => {
              const all: number[] = []
              const look = () => {
                const style = getComputedStyle(one, '::before')
                const share = style.translate === 'none' ? 0 : parseFloat(style.translate)
                all.push((share / 100) * parseFloat(style.width))
                if (all.length < 40) requestAnimationFrame(look)
                else done(all)
              }
              one.addEventListener('change', look, { once: true })
            }),
        )
        await control.getByText(name, { exact: true }).click()
        return way
      }
      await control.getByText('PC', { exact: true }).click()
      await page.waitForTimeout(400)
      const [left = [], right = []] = await control
        .locator('label')
        .evaluateAll((all: HTMLElement[]) => all.map((one) => [one.offsetLeft, one.offsetWidth]))
      for (const [name, end] of [
        ['Phone', right[0]! - left[0]!],
        ['PC', 0],
      ] as const) {
        const way = await wayOf(name)
        expect(Math.abs(way.at(-1)! - end), name).toBeLessThanOrEqual(1)
        if (reducedMotion === 'reduce') expect(new Set(way).size).toBe(1)
        else expect(new Set(way).size).toBeGreaterThan(3)
      }
    }
  })

  test(`"On this page" opens and closes softly, ${width} wide`, async ({ page, browserName }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      await page.emulateMedia({ reducedMotion })
      await page.goto('/privacy')
      const line = page.locator('.on-this-page')
      const closed = (await boxOf(line))[3]!
      for (const isOpening of [true, false]) {
        const heights = line.evaluate(
          (one) =>
            new Promise<number[]>((done) => {
              const all: number[] = []
              const look = () => {
                all.push(one.getBoundingClientRect().height)
                if (all.length < 50) requestAnimationFrame(look)
                else done(all)
              }
              one.addEventListener('toggle', look, { once: true })
            }),
        )
        await line.locator('summary').click()
        const all = await heights
        if (isOpening) expect(all.at(-1)).toBeGreaterThan(closed + 100)
        else expect(all.at(-1)).toBe(closed)
        if (reducedMotion === 'reduce') expect(new Set(all).size).toBe(1)
        // The others open it at once as long as they cannot do it.
        else if (browserName === 'chromium') expect(new Set(all).size).toBeGreaterThan(3)
      }
    }
  })
}

test('the keyboard shows its frame while something is pressed', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari reaches links with Tab only when the user says so')
  await page.goto('/privacy')
  const line = page.locator('.on-this-page summary')
  await line.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.down('Space')
  await expect(line).toBeFocused()
  await expect(line).toHaveCSS('outline-style', 'solid')
  await expect(line).toHaveCSS('outline-width', '3px')
  await page.keyboard.up('Space')
  await expect(page.locator('.on-this-page')).toHaveAttribute('open', '')
})
