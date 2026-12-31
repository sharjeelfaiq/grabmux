import {
  AI_GUIDE,
  FEEDBACK_PAGE,
  HELP_PAGE,
  REPORT_PAGE,
  TERMINAL_GUIDE,
  WEBSITE,
} from '@shared/app-info'
import type { FailureKind } from '@shared/facts/problems/failures'
import { WITHOUT_PAGE } from '@shared/facts/problems/help-pages'
import { safeAddress } from '@shared/facts/text/description'
import { SYSTEM } from '@platform/system'
import type { BackendOptions } from '@shared/backend/options'
import { EXTENSION_PAGES } from '@shared/backend/sign-in/extensions'

const PAGES = {
  feedback: FEEDBACK_PAGE,
  report: REPORT_PAGE,
  help: HELP_PAGE,
  home: WEBSITE,
  terminal: TERMINAL_GUIDE,
  aiApps: AI_GUIDE,
  ...EXTENSION_PAGES,
}

/** Opens one of the addresses in Grabmux's own code. Answers with a problem or null. */
export async function openPage(
  options: Pick<BackendOptions, 'openPage'>,
  name: keyof typeof PAGES,
  /** One of the messages in failures.ts, which has a page of its own in the help. */
  problem?: FailureKind,
): Promise<string | null> {
  if (!PAGES[name]) return 'There is no such form yet.'
  const hasPage = problem !== undefined && !WITHOUT_PAGE.includes(problem)
  return open(options, hasPage ? `${HELP_PAGE}/${problem}` : PAGES[name])
}

/** Opens a link that a stranger wrote below a video, if the user says yes to its whole address. */
export async function openLink(
  options: Pick<BackendOptions, 'openPage' | 'askToOpen'>,
  link: string,
): Promise<string | null> {
  const address = safeAddress(link)
  if (!address) return 'This is not the address of a web page.'
  return (await options.askToOpen(address)) ? open(options, address) : null
}

const open = (options: Pick<BackendOptions, 'openPage'>, address: string) =>
  options.openPage(address).then(
    () => null,
    () => `${SYSTEM} could not open your browser.`,
  )
