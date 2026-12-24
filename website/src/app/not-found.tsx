import type { Metadata } from 'next'
import { Page } from '@/components/page'
import { TextLink, TextPage } from '@/components/parts'

export const metadata: Metadata = { title: 'Page not found - Grabmux' }

export default function NotFound() {
  return (
    <Page path="/404">
      <TextPage
        title="This page does not exist"
        intro={<p>The address may be old or have a typing mistake.</p>}
      >
        <p>
          Go to the <TextLink href="/">start page</TextLink>,{' '}
          <TextLink href="/download">download Grabmux</TextLink> or{' '}
          <TextLink href="/help">look in the help</TextLink>.
        </p>
      </TextPage>
    </Page>
  )
}
