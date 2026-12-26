import { PHONE_SIZE, picturesOf, type Screen } from '@/lib/pictures'
import { newest } from '@/lib/site'

interface AppPictureProps {
  screen: Screen
  alt: string
  /** The picture at the top of a page is loaded first. */
  isFirst?: boolean
}

const PHONE = '(max-width: 767px)'
const DARK = '(prefers-color-scheme: dark)'

/**
 * A real picture of the app in the theme of the visitor. Phones get a part of it,
 * because the whole window would be too small to read.
 */
export function AppPicture({ screen, alt, isFirst }: AppPictureProps) {
  const file = (theme: string) => `/pictures/${theme}-${screen}`
  const { size, small } = picturesOf(newest.version)[screen]
  const part = { width: small.width, height: small.height }
  return (
    <picture>
      <source media={`${PHONE} and ${DARK}`} srcSet={`${file('dark')}-small.webp`} {...part} />
      <source media={PHONE} srcSet={`${file('light')}-small.webp`} {...part} />
      <source media={DARK} srcSet={`${file('dark')}.webp`} {...size} />
      <img
        src={`${file('light')}.webp`}
        {...size}
        alt={alt}
        loading={isFirst ? undefined : 'lazy'}
        fetchPriority={isFirst ? 'high' : undefined}
        className="block h-auto w-full rounded-lg border border-border"
      />
    </picture>
  )
}

/** The same screen of the Android app. */
export function PhonePicture({ screen, alt, isFirst }: AppPictureProps) {
  return (
    <picture>
      <source media={DARK} srcSet={`/pictures/dark-${screen}-phone.webp`} />
      <img
        src={`/pictures/light-${screen}-phone.webp`}
        {...PHONE_SIZE}
        alt={alt}
        loading={isFirst ? undefined : 'lazy'}
        className="block h-auto w-full rounded-xl border border-border"
      />
    </picture>
  )
}
