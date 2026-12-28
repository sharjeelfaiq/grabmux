import { FEEDBACK_PAGE, HELP_PAGE, REPORT_PAGE, WEBSITE } from '@shared/app-info'
import { SYSTEM } from '@platform/system'
import type { BackendOptions } from '@shared/backend/options'
import { EXTENSION_PAGES } from '@shared/backend/sign-in/extensions'

const PAGES = {
  feedback: FEEDBACK_PAGE,
  report: REPORT_PAGE,
  help: HELP_PAGE,
  home: WEBSITE,
  ...EXTENSION_PAGES,
}

/** Opens one of the addresses in Grabmux's own code. Answers with a problem or null. */
export async function openPage(
  options: Pick<BackendOptions, 'openPage'>,
  name: keyof typeof PAGES,
): Promise<string | null> {
  if (!PAGES[name]) return 'There is no such form yet.'
  return options.openPage(PAGES[name]).then(
    () => null,
    () => `${SYSTEM} could not open your browser.`,
  )
}
