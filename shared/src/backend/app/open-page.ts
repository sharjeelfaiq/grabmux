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
  return options.openPage(hasPage ? `${HELP_PAGE}/${problem}` : PAGES[name]).then(
    () => null,
    () => `${SYSTEM} could not open your browser.`,
  )
}
