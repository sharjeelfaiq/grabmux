import { REPORT_PAGE } from '@shared/app-info'

/** What the form for reports has to be, see docs/reports.md. Nothing may be added to it. */
export const REPORT_PAGE_FORM = /^https:\/\/tally\.so\/r\/[A-Za-z0-9]+$/

/** Who reads the answers, and where and how long they are kept. The website says the same. */
export const REPORT_FACTS =
  'Only the maker of Grabmux reads your answers. Tally, a company in Belgium, stores them in Europe. They are deleted after 12 months at the latest.'

interface ReportWords {
  /** The form without an account, which comes first. Null while there is none. */
  report: string | null
  github: string
  inSettings: string
  /** Below a failure, beside "Copy log". */
  besideLog: string
}

const ON_GITHUB: ReportWords = {
  report: null,
  github: 'Open the feedback form',
  inSettings:
    'The form opens in your browser. It needs a free GitHub account, and your answers are public. Read a log before you share it.',
  besideLog:
    'The form needs a free GitHub account, and your answers are public. Read the log before you share it. It names the video.',
}
const WITHOUT_ACCOUNT: ReportWords = {
  report: 'Report a problem',
  github: 'Use GitHub instead',
  inSettings: `The form opens in your browser and needs no account. Grabmux adds nothing to it. ${REPORT_FACTS} On GitHub you need a free account, and your answers are public. Read a log before you share it.`,
  besideLog: `The form needs no account, and Grabmux adds nothing to it. ${REPORT_FACTS} On GitHub they are public. You can paste the log if you want to. Read it first, because it names the video.`,
}

export const reportWords: ReportWords = REPORT_PAGE ? WITHOUT_ACCOUNT : ON_GITHUB
