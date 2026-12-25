// The last check, which stands for all others. all-checks.yml gives it the results of its jobs.
import { PARTS } from './parts.mjs'

/** What speaks against merging, in words. A part that did not change may be skipped. */
export function problems(needs) {
  const { result, outputs = {} } = needs.changed ?? {}
  if (result !== 'success') return [`Finding the changed parts: ${result}`]
  return Object.keys(PARTS).flatMap((name) => {
    const wanted = outputs[name]
    const { result } = needs[name] ?? {}
    if (wanted === 'true' && result === 'success') return []
    if (wanted === 'false' && result === 'skipped') return []
    return [
      `${name}: ${result ?? 'no result'}${wanted === 'true' ? '' : ', but it was not wanted'}`,
    ]
  })
}

if (import.meta.main) {
  const found = problems(JSON.parse(process.env.NEEDS))
  for (const problem of found) console.log(`::error::${problem}`)
  if (found.length === 0) console.log('Every part that changed has passed its tests.')
  process.exitCode = found.length > 0 ? 1 : 0
}
