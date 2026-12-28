import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const show = (image: HTMLImageElement) => void (image.dataset['loaded'] = '')

/** Fades in when it is loaded. One that the window still has is there at once. */
export function SoftPicture({ className, onLoad, ...others }: ComponentProps<'img'>) {
  return (
    <img
      alt=""
      ref={(image) => void (image?.complete && show(image))}
      onLoad={(event) => {
        show(event.currentTarget)
        onLoad?.(event)
      }}
      className={cn('soft-picture size-full', className)}
      {...others}
    />
  )
}
