import { marksOf } from '@/components/guide-parts'
import type { FunctionName } from '@/lib/functions'
import { has } from '@/lib/site'

/** Behind a sentence about something that is not finished yet. Only a build with SHOW_ALL=1 shows such sentences. */
export const Planned = ({ of }: { of: FunctionName }) =>
  has(of) &&
  marksOf(of).includes('Planned') && (
    <small className="text-[0.875rem] whitespace-nowrap text-muted-foreground"> (planned)</small>
  )
