import type { MakeScene, Scene } from './scene'

/**
 * Moves the scene of components/story.tsx with the scrolling (GM-266). It comes after the words, rests
 * when nobody sees it or nothing happens, and leaves its place to still pictures where less motion is
 * wanted, the window is too low, or the device cannot draw it. "live" and "plain" are for home.css.
 */

/** Without a word from the reader, the lines run for less than five seconds and then come to rest. */
const AWAKE = 4400
const PICTURES = '/pictures/start/3d-'

const clamp = (value: number, from: number, to: number) => Math.min(to, Math.max(from, value))

function canDraw(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl')
    const isPossible = Boolean(gl?.getExtension('ANGLE_instanced_arrays'))
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return isPossible
  } catch {
    return false
  }
}

async function picture(name: string): Promise<ImageBitmap> {
  const answer = await fetch(`${PICTURES}${name}.webp`)
  if (!answer.ok) throw new Error(`${name} is missing`)
  const file = await answer.blob()
  // Older browsers do not know the option.
  return createImageBitmap(file, { colorSpaceConversion: 'none' }).catch(() =>
    createImageBitmap(file),
  )
}

/** What Grabmux does while it saves, in the words of the apps. */
const stepAt = (percent: number) =>
  percent < 55
    ? 'Downloading the video'
    : percent < 80
      ? 'Downloading the sound'
      : percent < 92
        ? 'Joining picture and sound'
        : percent < 100
          ? 'Checking the file'
          : 'Saved'

export function startStory(): void {
  const story = document.querySelector<HTMLElement>('#story')
  const canvas = story?.querySelector('canvas')
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  if (!story || !canvas) return
  if (calm.matches || !matchMedia('(min-height: 560px)').matches || !canDraw())
    story.classList.add('plain')
  else run(story, canvas, calm)
}

function run(story: HTMLElement, canvas: HTMLCanvasElement, calm: MediaQueryList) {
  const caps = [...story.querySelectorAll<HTMLElement>('.cap')]
  const first = caps[0]!
  const words = first.querySelector<HTMLElement>('.copy')!
  const percentText = story.querySelector('.now b')!
  const stepText = story.querySelector('.now span')!
  const upright = matchMedia('(max-aspect-ratio: 21/20), (max-width: 899px)')
  const dark = matchMedia('(prefers-color-scheme: dark)')

  let scene: Scene | null = null
  let frame = 0
  let last = 0
  /** Where the story is: 0 the first screen, 4 the apps, 5 the saved file. */
  let place = 0
  let flow = 3
  let woken = 0
  let begun = 0
  let scale = Math.min(devicePixelRatio || 1, 1.75)
  let slowFrames = 0
  let shownCap = 0
  const look = { x: 0, y: 0, toX: 0, toY: 0 }

  const goal = () => {
    const { top, height } = story.getBoundingClientRect()
    return clamp((-top / (height - innerHeight)) * 5, 0, 5)
  }
  const isSeen = () => {
    const { top, bottom, height } = story.getBoundingClientRect()
    return !document.hidden && height > 0 && bottom > 0 && top < innerHeight
  }

  // The number that both apps show in the scene, in the typeface of the apps.
  const digits = document.createElement('canvas')
  digits.width = 256
  digits.height = 128
  const typeface = getComputedStyle(document.body).fontFamily
  let counted = -1
  function count(percent: number) {
    const pen = digits.getContext('2d')
    if (counted === percent || !pen) return
    counted = percent
    const text = `${percent}%`
    pen.fillStyle = '#000'
    pen.fillRect(0, 0, 256, 128)
    pen.font = `700 94.8px ${typeface}`
    pen.fillStyle = '#fff'
    pen.textAlign = 'right'
    pen.fillText(text, 252, 97)
    scene?.put('number', digits, Math.min(1, (pen.measureText(text).width + 6) / 256))
  }

  function say() {
    // While the camera rises to look at both devices, they pass where the words stand on a wide screen.
    const isPassing = place > 3.5 && place < 3.72 && !upright.matches
    const at = place < 0.42 ? 0 : isPassing ? -1 : Math.min(4, Math.round(place))
    if (at !== shownCap) {
      for (const [index, cap] of caps.entries()) cap.toggleAttribute('data-on', index === at)
      shownCap = at
      first.inert = at !== 0
    }
    if (place <= 2.6) return
    const percent = Math.round(clamp(place - 4, 0, 1) * 100)
    count(percent)
    percentText.textContent = `${percent}%`
    stepText.textContent = stepAt(percent)
  }

  /** On an upright screen the link lies right below the words, however many lines they have. */
  const below = () => {
    const end = (words.offsetTop + words.offsetHeight + 16) / canvas.clientHeight
    return clamp(1 - 2 * end - 0.53, -1.1, -0.35)
  }

  function tick(now: number) {
    frame = 0
    if (!scene || !isSeen()) return
    const between = Math.min(0.5, (now - last) / 1000 || 0.016)
    const passed = Math.min(0.05, between)
    last = now
    const to = goal()
    // On a slow device it comes to rest just as soon, in fewer pictures.
    const step = (to - place) * (1 - Math.exp(-between * 10))
    place = Math.abs(to - place - step) < 0.0004 ? to : place + step
    if (Math.abs(step) > 0.0002) woken = now
    const awake = clamp((AWAKE - (now - woken)) / 1200, 0, 1)
    flow += passed * 0.42 * awake + Math.abs(step) * 1.5
    look.x += (look.toX - look.x) * Math.min(1, passed * 4)
    look.y += (look.toY - look.y) * Math.min(1, passed * 4)
    begun ||= now

    const width = Math.round(canvas.clientWidth * scale)
    const height = Math.round(canvas.clientHeight * scale)
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height })
    scene.draw({
      width,
      height,
      place,
      flow,
      look,
      isNight: dark.matches,
      isTall: upright.matches,
      low: upright.matches ? below() : null,
      // It begins and ends with the view of the still picture before it.
      intro: Math.min(1, (now - begun) / 2400),
    })
    say()
    canvas.dataset.ready = ''

    // A device that cannot keep up gets fewer pixels.
    slowFrames = passed > 0.028 ? slowFrames + 1 : Math.max(0, slowFrames - 0.5)
    if (slowFrames > 24 && scale > 0.9) {
      scale *= 0.82
      slowFrames = 0
    }
    if (awake > 0 || place !== to) ask()
  }
  const ask = () => {
    frame ||= requestAnimationFrame(tick)
  }
  const stir = () => {
    if (!scene) return
    woken = performance.now()
    if (frame) return
    last = woken
    ask()
  }

  const screens = () => {
    const theme = dark.matches ? 'd' : 'l'
    return Promise.all([picture(`pc-${theme}`), picture(`phone-${theme}`)])
  }
  /** The still pictures take over. */
  function rest() {
    cancelAnimationFrame(frame)
    frame = 0
    scene = null
    story.classList.replace('live', 'plain')
    first.inert = false
  }
  async function begin() {
    try {
      const address = '/scene.js'
      const [{ makeScene }, film, link, [pc, phone]] = await Promise.all([
        import(/* @vite-ignore */ address) as Promise<{ makeScene: MakeScene }>,
        picture('film'),
        picture('link'),
        screens(),
      ])
      const gl = canvas.getContext('webgl', {
        alpha: false,
        antialias: true,
        powerPreference: 'high-performance',
      })
      const isSmall = upright.matches || navigator.hardwareConcurrency < 6
      scene = gl && makeScene(gl, { film, link, pc, phone, isSmall })
      if (!scene) return rest()
      count(0)
      place = goal()
      woken = performance.now()
      ask()
    } catch {
      rest()
    }
  }

  story.classList.add('live')
  if (document.readyState === 'complete') void begin()
  else addEventListener('load', () => void begin(), { once: true })
  addEventListener('scroll', stir, { passive: true })
  addEventListener('resize', stir)
  document.addEventListener('visibilitychange', stir)
  dark.addEventListener('change', () => {
    void screens().then(([pc, phone]) => {
      scene?.put('pc', pc)
      scene?.put('phone', phone)
      stir()
    }, rest)
  })
  addEventListener(
    'pointermove',
    ({ pointerType, clientX, clientY }) => {
      if (pointerType !== 'mouse') return
      look.toX = (clientX / innerWidth) * 2 - 1
      look.toY = (clientY / innerHeight) * 2 - 1
      if (isSeen()) stir()
    },
    { passive: true },
  )
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    rest()
  })
  calm.addEventListener('change', () => {
    if (calm.matches) rest()
  })
}
