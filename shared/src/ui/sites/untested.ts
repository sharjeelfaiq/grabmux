import { isUntested } from '@shared/facts/sites/sites'
import { checkAnyLink } from '@shared/facts/sites/untested-link'
import { checkVideoLink, type LinkCheck } from '@shared/facts/sites/video-link'
import { useAppStore } from '@shared/ui/app/app-store'

/** What both apps say before they open a page of a site that nobody tested. */
export const UNTESTED_NOTICE = {
  title: (site: string) => `Grabmux has not been tested with ${site}`,
  text: 'It may not work there. You can try it: Grabmux then looks for public videos on this page. Copy-protected, paid and private videos stay out, and so do videos with an age limit.',
  rule: 'Save only videos that you may save.',
  button: 'Try it',
}

export const UNTESTED_SETTING = {
  name: 'Try untested websites',
  note: 'For links of websites that are not in the list of sites. Grabmux tells you before it opens one, and it may not work there.',
}

/** Checks a link that the user pasted. Other parts of Grabmux open only the sites that it knows. */
export function checkPasted(link: string): LinkCheck {
  const check = checkAnyLink(link)
  // A shared link can arrive before the settings do. The backend looks at them again.
  const isAllowed = useAppStore.getState().settings?.untestedSites ?? true
  if (!check.ok || !isUntested(check.id) || isAllowed) return check
  const known = checkVideoLink(link)
  if (known.ok) return known
  const message = `${known.message} You can allow others in Settings under Internet.`
  return { ...known, message }
}

/** Whether the queue takes the link before its video was read. */
export const canSaveAtOnce = (link: string): boolean => checkVideoLink(link).ok
