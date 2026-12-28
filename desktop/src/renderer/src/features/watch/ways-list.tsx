import { KEYS_AND_MOUSE } from '@shared/ui/watch/watch-ways'

/** The keys while watching, each with what it does. */
export const WaysList = ({ id, className }: { id?: string; className: string }) => (
  <dl id={id} aria-label={KEYS_AND_MOUSE.name} className={`space-y-1.5 text-sm ${className}`}>
    {KEYS_AND_MOUSE.ways.map(({ how, does }) => (
      <div key={how} className="flex justify-between gap-4">
        <dt>{how}</dt>
        <dd className="text-right text-muted-foreground">{does}</dd>
      </div>
    ))}
  </dl>
)
