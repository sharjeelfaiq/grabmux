import type { ComponentProps } from 'react'
import { FAVOURITE, turnFavourite, useIsFavourite } from '@shared/ui/saved/favourites'
import { Icon, IconButton } from '@/ui/icon'
import { cn } from '@/lib/utils'

interface FavouriteButtonProps extends Pick<ComponentProps<'button'>, 'className'> {
  /** The number of the saved video. */
  id: number
  onProblem: (problem: string) => void
}

/** The heart is filled for a favourite, so that it does not depend on its colour alone. */
export function FavouriteButton({ id, onProblem, className }: FavouriteButtonProps) {
  const isFavourite = useIsFavourite(id)
  return (
    <IconButton
      name="heartFull"
      label={FAVOURITE}
      aria-keyshortcuts="H"
      aria-pressed={isFavourite}
      onClick={() => void turnFavourite(id, onProblem)}
      className={cn(
        '[&_path]:transition-[opacity,stroke] [&_path]:duration-(--motion-short) [&_path:last-child]:opacity-0',
        'aria-pressed:text-foreground aria-pressed:[&_path:last-child]:opacity-100',
        className,
      )}
    />
  )
}

/** On the picture of a favourite in a list. */
export const FavouriteMark = () => (
  <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-tag text-primary">
    <Icon name="heartFull" className="size-3.5" />
  </span>
)
