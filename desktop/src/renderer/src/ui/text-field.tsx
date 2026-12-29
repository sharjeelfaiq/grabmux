import { useId, type ComponentProps, type ReactNode } from 'react'
import { Problem } from './line'
import { cn } from '@/lib/utils'

/** Only the field, for places that say its name themselves. */
export function TextField({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'h-10 min-w-0 rounded-md border border-input bg-muted px-3 placeholder:text-muted-foreground aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  )
}

interface FieldProps extends ComponentProps<'input'> {
  /** Stands above it and stays there. Without one, aria-label says the name that stands near it already. */
  label?: string
  /** Stands directly below it, and says how to repair it. */
  problem?: string | null | false | undefined
  /** Its unit or its button. */
  beside?: ReactNode
}

/** A mistake may be found by a button that is far away. */
const show = (problem: HTMLElement | null) => problem?.scrollIntoView({ block: 'nearest' })

/** A field for a few words or a number, with its name and what is wrong with it. */
export function Field({ label, problem, beside, className, ...props }: FieldProps) {
  const id = useId()
  return (
    <div className="grid w-full min-w-0 grid-cols-1 content-start gap-1.5">
      {label && (
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <TextField
          id={id}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? `${id}-problem` : undefined}
          className={cn('flex-1 basis-30', className)}
          {...props}
        />
        {beside}
      </div>
      {problem && (
        <Problem ref={show} id={`${id}-problem`}>
          {problem}
        </Problem>
      )}
    </div>
  )
}
