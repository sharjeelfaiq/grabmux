import { TextLink } from '@/components/parts'
import { Sign } from '@/components/sign'

/**
 * Hands a link to the installed app. The script in src/script does it, and the link stays in the
 * browser: vercel.json forbids that a form is sent.
 */
export function OpenField({ systems }: { systems: string }) {
  return (
    <form data-open-in-app={systems} noValidate className="open" id="open">
      <label htmlFor="video-link">Is it installed already? Paste a video link</label>
      <div className="row">
        <input
          id="video-link"
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          aria-describedby="open-answer open-hint"
        />
        <button className="on-yellow">Open in Grabmux</button>
      </div>
      <div className="answer">
        <Sign />
        <p id="open-answer" role="status" />
      </div>
      <p id="open-hint">
        It opens the app on this device with the video, and you choose there what to save. The link
        goes only to the app. No app yet?{' '}
        <TextLink href="/download">Download it for Windows 11</TextLink> or{' '}
        <TextLink href="/download#android">for Android</TextLink>.
      </p>
      <noscript>
        <p>This field needs JavaScript. You can paste the link in Grabmux itself instead.</p>
      </noscript>
    </form>
  )
}
