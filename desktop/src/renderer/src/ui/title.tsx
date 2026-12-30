import type { ComponentProps } from 'react'
import { hasTallLetters } from '@shared/ui/common/tall-letters'
import { cn } from '@/lib/utils'

interface TitleProps extends ComponentProps<'p'> {
  as?: 'p' | 'span' | 'h1' | 'h2' | 'h3'
  children: string
}

/**
 * The title of a video in any language. One in Urdu or Arabic begins at the right, and letters with signs above and below
 * get higher lines, so that nothing is cut off where the title is shortened.
 */
export const Title = ({ as: Tag = 'p', className, children, ...props }: TitleProps) => (
  <Tag
    dir="auto"
    className={cn('text-start', className, hasTallLetters(children) && 'leading-[1.6]')}
    {...props}
  >
    {children}
  </Tag>
)
