import type { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { answer, answerWithPicture, STRANGE_PICTURE, STRANGERS } from './answer'
import type { AiLists } from './ai-lists'
import type { AiRules } from './ai-rules'
import type { AiSaved } from './ai-saved'

const words = z.string().min(1).max(200)
const listed = z.object({
  title: z.string(),
  channel: z.string(),
  seconds: z.number().nullable(),
  link: z.string(),
})
const list = z.object({ name: z.string(), videos: z.array(listed) })
const place = z.object({
  title: z.string(),
  link: z.string(),
  where: z
    .enum(['title', 'said', 'below'])
    .describe('In the title, in what is said, or in the words that were posted below the video'),
  seconds: z.number().nullable().describe('The time in the video, where something is said'),
  text: z.string().nullable().describe('What stands there. Null if only the title fits'),
  isAutomatic: z.boolean().describe('Made by speech recognition, so it can have mistakes'),
})

interface Finders {
  rules: AiRules
  lists: AiLists
  saved: AiSaved
}

/** The tools that find videos and look into the saved ones. None of them changes anything. */
export function addFindTools(server: McpServer, { rules, lists, saved }: Finders): void {
  server.registerTool(
    'search_videos',
    {
      title: 'Search YouTube',
      description: `Searches YouTube without a sign-in and gives up to 10 videos with their links. Nothing is saved. ${STRANGERS}`,
      inputSchema: z.strictObject({ words }),
      outputSchema: list,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    answer(rules, async ({ words }: { words: string }) => ({ ...(await lists.search(words)) })),
  )
  server.registerTool(
    'list_videos',
    {
      title: 'List the videos of a channel',
      description: `Gives the first 30 videos of a public channel or playlist with their links. Those of a channel are its newest. A playlist has the order that its owner chose. Nothing is saved. ${STRANGERS}`,
      inputSchema: z.strictObject({
        link: z.string().min(1).max(4000).describe('The address of the channel or playlist'),
      }),
      outputSchema: list,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    answer(rules, async ({ link }: { link: string }) => ({ ...(await lists.open(link)) })),
  )
  server.registerTool(
    'search_saved',
    {
      title: 'Search the saved videos',
      description: `Finds videos that the user has saved, by their title, by what is said in them and by the words below them. Gives up to 20 places. Works only if the user allows it in Grabmux. ${STRANGERS}`,
      inputSchema: z.strictObject({
        words: words.describe('All of them must fit. Quotation marks keep words together'),
      }),
      outputSchema: z.object({
        places: z.array(place),
        more: z.number().describe('How many more places there are. More words find fewer'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    answer(rules, ({ words }: { words: string }) => saved.search(words)),
  )
  server.registerTool(
    'look_at_saved',
    {
      title: 'Look at a saved video',
      description: `Gives one picture of a video that the user has saved. Works only if the user allows it in Grabmux. ${STRANGE_PICTURE}`,
      inputSchema: z.strictObject({
        link: z.string().min(1).max(4000).describe('The link of the saved video'),
        seconds: z.number().min(0).max(1_000_000).describe('The time in the video'),
      }),
      outputSchema: z.object({
        title: z.string(),
        seconds: z.number(),
        note: z.string().nullable(),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    answerWithPicture(rules, (input: { link: string; seconds: number }) => saved.look(input)),
  )
}
