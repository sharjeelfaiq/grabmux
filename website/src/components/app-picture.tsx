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

interface SourceProps {
  file: string
  media?: string
  size?: { width: number; height: number }
}
/** The browser takes the first line that fits. AVIF is a third smaller and looks the same (GM-368). */
const Source = ({ file, media, size }: SourceProps) => (
  <>
    <source type="image/avif" media={media} srcSet={`${file}.avif`} {...size} />
    {media && <source media={media} srcSet={`${file}.webp`} {...size} />}
  </>
)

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
      <Source media={`${PHONE} and ${DARK}`} file={`${file('dark')}-small`} size={part} />
      <Source media={PHONE} file={`${file('light')}-small`} size={part} />
      <Source media={DARK} file={file('dark')} size={size} />
      <Source file={file('light')} size={size} />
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
      <Source media={DARK} file={`/pictures/dark-${screen}-phone`} />
      <Source file={`/pictures/light-${screen}-phone`} />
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
