import type { ReactNode } from 'react'
import { hasOn } from '@/lib/site'
import { shotFile, SHOTS, type ShotApp, type ShotScreen } from '@/lib/shots'

const DARK = '(prefers-color-scheme: dark)'

interface PictureProps<App extends ShotApp> {
  app: App
  screen: ShotScreen<App>
  alt: string
}

/** One screen of an app in the theme of the visitor. */
export function ScreenPicture<App extends ShotApp>({ app, screen, alt }: PictureProps<App>) {
  const light = shotFile(app, screen, 'light')
  const dark = shotFile(app, screen, 'dark')
  return (
    <picture>
      <source type="image/avif" media={DARK} srcSet={`${dark}.avif`} />
      <source media={DARK} srcSet={`${dark}.webp`} />
      <source type="image/avif" srcSet={`${light}.avif`} />
      <img src={`${light}.webp`} {...SHOTS[app].size} alt={alt} loading="lazy" />
    </picture>
  )
}

interface ShotProps<App extends ShotApp> extends PictureProps<App> {
  /** What the picture is about. docs.css has the place of each mark. */
  mark?: 'paste-pc' | 'qualities' | 'start-all' | 'ai-switch'
  /** The line below it. */
  children: ReactNode
}

/** A picture in a guide. It shows the new look, so it waits for the version that has it. */
export function Shot<App extends ShotApp>({ mark, children, ...picture }: ShotProps<App>) {
  if (!hasOn(picture.app === 'pc' ? 'windows' : 'android', 'look')) return null
  return (
    <figure className={picture.app === 'phone' ? 'small' : undefined}>
      <div>
        <ScreenPicture {...picture} />
        {mark && <i className={`mark mark-${mark}`} />}
      </div>
      <figcaption>{children}</figcaption>
    </figure>
  )
}
