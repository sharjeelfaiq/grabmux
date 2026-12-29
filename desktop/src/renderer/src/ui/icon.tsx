import type { ComponentProps } from 'react'
import { ICONS, type IconName } from '@shared/ui/common/icons'
import { cn } from '@/lib/utils'

interface IconProps {
  name: IconName
  className?: string
}

/** Only a drawing. What it means is said by the words beside it, or by the button around it. */
export function Icon({ name, className }: IconProps) {
  const { line, solid }: { line?: string; solid?: string } = ICONS[name]
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn('size-5.5 shrink-0', className)}>
      {line && (
        <path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {solid && <path d={solid} fill="currentColor" />}
    </svg>
  )
}

interface IconButtonProps extends ComponentProps<'button'> {
  name: IconName
  /** For screen readers, and shown while the pointer or the keyboard rests on it. */
  label: string
  /** What is shown, if screen readers need more than that. */
  tip?: string
}

/** A button without words, for what everybody knows. */
export const IconButton = ({ name, label, tip = label, className, ...props }: IconButtonProps) => (
  <button
    type="button"
    aria-label={label}
    data-tip={tip}
    className={cn(
      'target relative grid size-10 shrink-0 place-items-center rounded-[20px] hover:bg-muted active:rounded-md disabled:text-foreground/38 aria-expanded:bg-muted aria-pressed:bg-chosen aria-[current]:bg-chosen',
      className,
    )}
    {...props}
  >
    <Icon name={name} />
  </button>
)
