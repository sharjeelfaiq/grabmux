import { countDownloads, healthInWords, type Health } from '@shared/facts/problems/health'

/** The page that stands in for a page with an error in it. */
export const CRASH = {
  title: 'Something went wrong',
  message:
    'This page of Grabmux has an error. Your saved videos are not affected, and downloads go on.',
  again: 'Open again',
  copy: 'Copy report',
  copied: 'The report was copied. It has no links and no names of videos, and nothing was sent.',
}

/** In Settings, once there is something to tell. */
export const HEALTH = {
  name: 'Downloads and errors',
  note: 'Grabmux counts this on this device and sends nothing. The report has no links and no names of videos.',
}

/** Line by line. Nothing before the first download and the first error. */
export const healthLines = (health: Health): string[] =>
  [
    countDownloads(health) > 0 && `${healthInWords(health)}.`,
    health.crashes > 0 && `Errors that nobody expected: ${health.crashes}.`,
  ].filter((line) => line !== false)

export const askHealthLines = async (): Promise<string[]> => healthLines(await grabmux.getHealth())

/** Keeps an error on the device, for a report by the user. */
export function noteCrash(error: unknown): void {
  const text = error instanceof Error ? (error.stack ?? String(error)) : String(error)
  // It may be the connection to the backend itself that has the error.
  try {
    grabmux.noteCrash({ text: text.slice(0, 10_000) }).catch(() => undefined)
  } catch {
    // Then nobody can keep it.
  }
}
