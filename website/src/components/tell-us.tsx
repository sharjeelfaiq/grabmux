import { REPORT_FACTS } from '@app/facts/problems/reports'
import { TextLink } from '@/components/parts'
import { FEEDBACK_PAGE, REPORT_PAGE } from '@/lib/site'

/** Where questions and problems go: the form without an account first, if there is one. */
export function TellUs({ verb }: { verb: 'Ask' | 'Tell us' }) {
  if (!REPORT_PAGE) {
    return (
      <>
        <TextLink href={FEEDBACK_PAGE}>{verb} in the feedback form</TextLink>. It needs a free
        GitHub account, and what you write there is public.
      </>
    )
  }
  return (
    <>
      <TextLink href={REPORT_PAGE}>{verb} in our form</TextLink>. It needs no account.{' '}
      {REPORT_FACTS} You can also use <TextLink href={FEEDBACK_PAGE}>the form on GitHub</TextLink>,
      which needs a free account. What you write there is public.
    </>
  )
}
