import type { Metadata } from 'next'
import { Page } from '@/components/page'
import { MainButton, TextLink, TextPage } from '@/components/parts'

export const metadata: Metadata = { title: 'Page not found - Grabmux' }

export default function NotFound() {
  return (
    <Page path="/404">
      <TextPage
        title="This page does not exist"
        intro={<p>The address may be old or have a typing mistake.</p>}
      >
        <div className="both-apps">
          <MainButton href="/docs">Look in the docs</MainButton>
          <MainButton href="/" isSecond>
            Go to the start page
          </MainButton>
        </div>
        <p className="mt-6">
          You can also <TextLink href="/download">download Grabmux</TextLink>.
        </p>
      </TextPage>
    </Page>
  )
}
