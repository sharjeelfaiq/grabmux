import type { ReactNode } from 'react'
import type { FunctionName } from '@/lib/functions'

/** The groups of the side bar, in its order. */
export const GROUPS = {
  start: 'Start',
  save: 'Save videos',
  downloading: 'Downloading',
  saved: 'Your saved videos',
  /** Hidden as long as each of its guides is about something planned. */
  terminal: 'Terminal',
  ai: 'AI apps (MCP)',
  problems: 'Problems',
} as const
export type GroupId = keyof typeof GROUPS

export interface Section {
  /** Without one, it belongs to the first sentence of the guide. */
  heading?: string
  /** Left out until a published version has this function. */
  needs?: FunctionName
  content: ReactNode
}

/** One page of the docs. It answers one question, in at most seven steps. */
export interface Guide {
  /** The end of its address, below /docs. The quick start has none, because it is /docs itself. */
  id: string
  group: GroupId
  /** What the reader wants to do. It is the heading. */
  name: string
  /** For the side bar, where the name is too long. */
  short?: string
  /** For search engines: 15 to 65 characters. */
  title: string
  /** For search engines: 120 to 160 characters. */
  description: string
  /** The answer in one or two sentences. */
  lead: ReactNode
  /** The functions it explains. It is there as soon as a published app has the first one. */
  functions: readonly [FunctionName, ...FunctionName[]]
  /** Other words that people look for in the search of the docs. */
  words: string
  sections: readonly Section[]
  /** Two or three pages that help next: ids of guides, or addresses. */
  related: readonly string[]
  /** The day of the first version of this text, and of its last change. */
  written: string
  changed?: string
}
