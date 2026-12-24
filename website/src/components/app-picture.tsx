interface AppPictureProps {
  screen: 'downloading' | 'video'
  alt: string
  /** The picture at the top of a page is loaded first. */
  isFirst?: boolean
}

const PHONE = '(max-width: 767px)'
const DARK = '(prefers-color-scheme: dark)'

/**
 * A real picture of the app in the theme of the visitor. Phones get the part beside the menu,
 * because the whole window would be too small to read.
 */
export function AppPicture({ screen, alt, isFirst }: AppPictureProps) {
  const file = (theme: string) => `/pictures/${theme}-${screen}`
  const small = { width: 728, height: 576 }
  return (
    <picture>
      <source media={`${PHONE} and ${DARK}`} srcSet={`${file('dark')}-small.webp`} {...small} />
      <source media={PHONE} srcSet={`${file('light')}-small.webp`} {...small} />
      <source media={DARK} srcSet={`${file('dark')}.webp`} width={944} height={712} />
      <img
        src={`${file('light')}.webp`}
        width={944}
        height={712}
        alt={alt}
        loading={isFirst ? undefined : 'lazy'}
        fetchPriority={isFirst ? 'high' : undefined}
        className="block h-auto w-full rounded-md border border-input"
      />
    </picture>
  )
}
