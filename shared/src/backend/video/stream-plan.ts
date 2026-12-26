import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'

const PLAN_FILE = 'streams.json'

const planSchema = z
  .array(
    z.object({
      // The names go back to yt-dlp, where some other characters have a meaning.
      id: z.string().regex(/^\w[\w.-]*$/),
      bytes: z.number().nullable(),
      /** Changes when YouTube makes the stream again. */
      version: z.string().nullable(),
    }),
  )
  .min(1)
/** The streams that a download consists of. */
type StreamPlan = z.infer<typeof planSchema>

const infoSchema = z.object({
  formats: z.array(
    z.object({
      format_id: z.string(),
      filesize: z.number().nullish(),
      url: z.string().nullish(),
    }),
  ),
})

/** The streams that yt-dlp chose, if this line of its output names them. */
export const chosenStreams = (line: string): string[] | undefined =>
  /^\[info\] .*: Downloading \d+ format\(s\): (\S+)$/.exec(line)?.[1]?.split('+')

/** Answers with nothing if the video does not have all of these streams. */
function planOf(infoJson: string, ids: readonly string[]): StreamPlan | undefined {
  const info = infoSchema.safeParse(parseJson(infoJson))
  const plan = ids.map((id) => {
    const format = info.data?.formats.find(({ format_id }) => format_id === id)
    const version = /[?&/]lmt[=/](\d+)/.exec(format?.url ?? '')?.[1] ?? null
    return format && { id, bytes: format.filesize ?? null, version }
  })
  return planSchema.safeParse(plan).data
}

/** Writes down what is being downloaded, for a later attempt. */
export async function savePlan(
  workFolder: string,
  infoJson: string,
  ids: readonly string[],
): Promise<void> {
  const plan = planOf(infoJson, ids)
  if (plan) await writeFile(join(workFolder, PLAN_FILE), JSON.stringify(plan))
}

export const readPlan = async (workFolder: string): Promise<StreamPlan | undefined> =>
  planSchema.safeParse(
    parseJson(await readFile(join(workFolder, PLAN_FILE), 'utf8').catch(() => '')),
  ).data

/** True if both have these streams, and they are the same. */
export function isSamePlan(one: string, other: string, ids: readonly string[]): boolean {
  const plan = planOf(one, ids)
  return plan !== undefined && isStillOffered(plan, other)
}

/** True if YouTube still offers exactly the same streams. */
export const isStillOffered = (plan: StreamPlan, infoJson: string): boolean =>
  isDeepStrictEqual(
    planOf(
      infoJson,
      plan.map(({ id }) => id),
    ),
    plan,
  )

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
