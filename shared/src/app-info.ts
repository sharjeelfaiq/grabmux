export const APP_NAME = 'Grabmux'
/** The website and its help. Nothing is ever added to these addresses. */
export const WEBSITE = 'https://grabmux.app'
export const HELP_PAGE = `${WEBSITE}/help`
/** The form on GitHub. Nothing is ever added to this address. */
export const FEEDBACK_PAGE =
  'https://github.com/sharjeelfaiq/grabmux/issues/new?template=feedback.yml'
/**
 * The form for reports without an account, such as tally.so/r/abc123 with https:// before it. While it is empty, the
 * apps and the website offer only the form on GitHub. docs/reports.md says how to make it. Nothing is
 * ever added to this address.
 */
export const REPORT_PAGE: string = ''
/** Windows shows notifications only for the name in the Start menu entry: appId in electron-builder.yml. */
export const APP_ID = 'com.grabmux.app'
