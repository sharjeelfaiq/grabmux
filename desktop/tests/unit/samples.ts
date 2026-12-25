import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseDetails, type VideoDetails } from '@shared/backend/video/parse-details'

export const sample = (name: string) =>
  readFileSync(join(import.meta.dirname, '../samples', name), 'utf8')

export function sampleDetails(name: string): VideoDetails {
  const result = parseDetails(sample(`${name}.json`))
  if (result.status !== 'ok') throw new Error(`The sample ${name} is not a normal video`)
  return result.details
}
