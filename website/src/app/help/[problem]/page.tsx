import type { Metadata } from 'next'
import type { FailureKind } from '@app/facts/problems/failures'
import { DocsPage, SeeAlso } from '@/components/docs-page'
import { Steps, TextLink } from '@/components/parts'
import { TellUs } from '@/components/tell-us'
import { Way } from '@/components/way'
import { DESCRIPTIONS } from '@/content/descriptions'
import { ANSWERS, PROBLEMS, textOf } from '@/content/problems'
import { relatedTo } from '@/content/related'
import { pageMetadata, systems } from '@/lib/site'

interface Props {
  params: Promise<{ problem: FailureKind }>
}

export const dynamicParams = false
export const generateStaticParams = () => PROBLEMS.map((problem) => ({ problem }))

/** Search engines cut titles that are much longer than 60 characters. */
const titleOf = (message: string) => {
  const title = `${message} - Grabmux help`
  return title.length > 60 ? `${message} - Grabmux` : title
}

const pageOf = (problem: FailureKind) => ({
  path: `/help/${problem}`,
  title: titleOf(textOf(problem).title),
  description: DESCRIPTIONS[problem],
  heading: textOf(problem).title,
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return pageMetadata(pageOf((await params).problem))
}

/** One message of the app. Its address stands in the apps and in search engines, so it stays below /help. */
export default async function ProblemPage({ params }: Props) {
  const { problem } = await params
  const { title, message } = textOf(problem)
  const { meaning, steps, more } = ANSWERS[problem]
  return (
    <DocsPage {...pageOf(problem)}>
      <article>
        <Way path={`/help/${problem}`} />
        <h1>{title}</h1>
        <p className="lead">{message}</p>
        <section>
          <h2>What it means</h2>
          <p>{meaning}</p>
        </section>
        <section>
          <h2>What you can do</h2>
          <Steps>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </Steps>
          {more && <p>{more}</p>}
        </section>
        <SeeAlso pages={relatedTo(problem)} />
        <footer className="about-guide">
          <p>
            Did this not help? <TellUs verb="Tell us" /> Read a log before you share it, because it
            names the video.
          </p>
          <p>
            This page belongs to Grabmux, a free app for {systems} that saves public videos you own
            or have permission to save. <TextLink href="/download">See the download page</TextLink>
          </p>
        </footer>
      </article>
    </DocsPage>
  )
}
