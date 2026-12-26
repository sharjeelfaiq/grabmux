import { TextLink } from '@/components/parts'
import { android } from '@/lib/site'

/**
 * Hands a link to the installed app. The script in src/script does it, and the link stays in the
 * browser: vercel.json forbids that a form is sent.
 */
export function OpenField({ systems }: { systems: string }) {
  return (
    <form data-open-in-app={systems} noValidate className="max-w-[56ch]">
      <label htmlFor="video-link" className="font-semibold">
        Already have Grabmux? Paste a video link
      </label>
      <div className="mt-2 flex flex-wrap gap-2 rounded-lg border-2 border-input p-1.5 has-[input:focus-visible]:border-foreground">
        <input
          id="video-link"
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          aria-describedby="open-answer open-hint"
          className="min-w-0 flex-[999_1_12rem] rounded-md bg-transparent px-3.5 py-2.5 placeholder:text-muted-foreground aria-[invalid=true]:bg-muted"
        />
        <button className="flex-[1_0_auto] rounded-md bg-muted px-5 py-2.5 font-semibold hover:bg-muted-hover">
          Open in Grabmux
        </button>
      </div>
      <p id="open-answer" role="status" className="mt-2 text-[15px]" />
      <p id="open-hint" className="text-[15px] text-muted-foreground">
        It opens the app on this device with the video, and you choose there what to save. The link
        goes only to the app. No app yet?{' '}
        <TextLink href="/download">Download it for Windows 11</TextLink>
        {android && (
          <>
            {' '}
            or <TextLink href="/download#android">for Android</TextLink>
          </>
        )}
        .
      </p>
      <noscript>
        <p className="mt-2 text-[15px]">
          This field needs JavaScript. You can paste the link in Grabmux itself instead.
        </p>
      </noscript>
      <script type="module" src="/open-in-app.js" async />
    </form>
  )
}
