import type { Metadata } from 'next'
import type { FailureKind } from '@app/failures'
import { Page } from '@/components/page'
import { Steps } from '@/components/parts'
import { TellUs } from '@/components/tell-us'
import { ANSWERS, PROBLEMS, textOf } from '@/content/problems'
import { pageMetadata } from '@/lib/site'

interface Props {
  params: Promise<{ problem: FailureKind }>
}

export const dynamicParams = false
export const generateStaticParams = () => PROBLEMS.map((problem) => ({ problem }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { problem } = await params
  const { title, message } = textOf(problem)
  return pageMetadata({
    path: `/help/${problem}`,
    title: `${title} - Grabmux help`,
    description: `${message} What this message of Grabmux means and what you can do.`,
  })
}

const HEADING = 'mt-9 mb-3 text-[21px] leading-snug font-semibold'

export default async function ProblemPage({ params }: Props) {
  const { problem } = await params
  const { title, message } = textOf(problem)
  const { meaning, steps, more } = ANSWERS[problem]
  return (
    <Page path={`/help/${problem}`}>
      <article className="mx-auto max-w-[1120px] px-5 pt-10 pb-20 md:pt-14">
        <p>
          <a href="/help#messages" className="inline-block py-1 text-link">
            All messages
          </a>
        </p>
        <h1 className="mt-4 max-w-[24ch] font-display text-[36px] leading-[1.08] font-semibold md:text-[48px]">
          {title}
        </h1>
        <div className="max-w-[66ch]">
          <p className="mt-5 text-[19px]">{message}</p>
          <h2 className={HEADING}>What it means</h2>
          <p>{meaning}</p>
          <h2 className={HEADING}>What you can do</h2>
          <Steps>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </Steps>
          {more && <p className="mt-5">{more}</p>}
          <p className="mt-10 border-t border-border pt-5 text-muted-foreground">
            Did this not help? <TellUs verb="Tell us" /> Read a log before you share it, because it
            names the video.
          </p>
        </div>
      </article>
    </Page>
  )
}
