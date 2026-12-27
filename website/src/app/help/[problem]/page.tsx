import type { Metadata } from 'next'
import type { FailureKind } from '@app/failures'
import { Page } from '@/components/page'
import { Bullets, Steps, TextLink } from '@/components/parts'
import { TellUs } from '@/components/tell-us'
import { Way } from '@/components/way'
import { DESCRIPTIONS } from '@/content/descriptions'
import { ANSWERS, PROBLEMS, textOf } from '@/content/problems'
import { relatedTo } from '@/content/related'
import { pageMetadata } from '@/lib/site'

interface Props {
  params: Promise<{ problem: FailureKind }>
}

export const dynamicParams = false
export const generateStaticParams = () => PROBLEMS.map((problem) => ({ problem }))

const pageOf = (problem: FailureKind) => ({
  path: `/help/${problem}`,
  title: `${textOf(problem).title} - Grabmux help`,
  description: DESCRIPTIONS[problem],
  heading: textOf(problem).title,
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return pageMetadata(pageOf((await params).problem))
}

const HEADING = 'mt-9 mb-3 text-[21px] leading-snug font-semibold'

export default async function ProblemPage({ params }: Props) {
  const { problem } = await params
  const { title, message } = textOf(problem)
  const { meaning, steps, more } = ANSWERS[problem]
  return (
    <Page {...pageOf(problem)}>
      <article className="mx-auto max-w-[1180px] px-5 pt-10 pb-24 md:pt-14">
        <Way path={`/help/${problem}`} />
        <h1 className="mt-4 max-w-[22ch] title-part">{title}</h1>
        <div className="max-w-[66ch]">
          <p className="mt-5 text-[20px] leading-normal">{message}</p>
          <h2 className={HEADING}>What it means</h2>
          <p>{meaning}</p>
          <h2 className={HEADING}>What you can do</h2>
          <Steps>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </Steps>
          {more && <p className="mt-5">{more}</p>}
          <h2 className={HEADING}>See also</h2>
          <Bullets>
            {relatedTo(problem).map(({ name, path }) => (
              <li key={path}>
                <TextLink href={path}>{name}</TextLink>
              </li>
            ))}
          </Bullets>
          <p className="mt-10 border-t border-border pt-5 text-muted-foreground">
            Did this not help? <TellUs verb="Tell us" /> Read a log before you share it, because it
            names the video.
          </p>
        </div>
      </article>
    </Page>
  )
}
