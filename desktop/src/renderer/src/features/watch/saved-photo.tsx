import { useEffect, useState } from 'react'
import { watchAddress } from '@shared/facts/watch/watch-address'
import { useWatchStore, type Watched } from '@shared/ui/watch/watch-store'
import { cn } from '@/lib/utils'

/** Shows one saved photo whole. The next one is only made ready. */
export function SavedPhoto({ one, isShown }: { one: Watched; isShown: boolean }) {
  const { way, fail } = useWatchStore()
  const [isBroken, setIsBroken] = useState(false)
  useEffect(() => {
    if (isShown && isBroken) void fail()
  }, [isShown, isBroken, fail])
  return (
    <img
      data-way={isShown ? way : undefined}
      data-shown={isShown || undefined}
      src={watchAddress(one.item.id, one.index)}
      alt={isShown ? one.title : ''}
      decoding="async"
      draggable={false}
      onError={() => setIsBroken(true)}
      className={cn('absolute inset-0 size-full object-contain', isShown ? 'watched' : 'invisible')}
    />
  )
}
