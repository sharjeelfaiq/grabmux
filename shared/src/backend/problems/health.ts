import { healthInWords, healthOf, type Health } from '@shared/facts/problems/health'
import type { BackendOptions } from '@shared/backend/options'

type HealthOptions = Pick<BackendOptions, 'settings' | 'crashes'>

export const getHealth = async ({ settings, crashes }: HealthOptions): Promise<Health> =>
  healthOf(settings.ends, await crashes.count())

/** What the user can copy: the errors, how the last downloads ended, and how often for which reason. */
export async function healthReport(options: HealthOptions): Promise<string> {
  const reasons = new Map<string, number>()
  for (const ended of options.settings.ends) {
    if (ended !== 'saved') reasons.set(ended, (reasons.get(ended) ?? 0) + 1)
  }
  const downloads = [
    healthInWords(await getHealth(options)),
    ...[...reasons].sort(([, a], [, b]) => b - a).map(([reason, count]) => `${reason}: ${count}`),
  ]
  return [await options.crashes.report(), downloads.join('\n')].join('\n\n')
}
