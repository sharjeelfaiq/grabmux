import { ScreenPicture } from '@/components/shot'
import { hasOn } from '@/lib/site'

/** What the guides say about each step, on a PC and on a phone. */
const STEPS = [
  {
    name: 'Paste the link',
    pc: [
      `Copy the link of a video and press Paste${hasOn('windows', 'mouse') ? ', or drag the link into the window' : ''}.`,
      'Grabmux shows the title, the length and the picture before it downloads anything.',
    ],
    phone: [
      'Tap Share where you watch the video and choose Grabmux. Or copy the link and press Paste.',
      'Grabmux shows the title, the length and the picture before it downloads anything.',
    ],
  },
  {
    name: 'Choose the quality',
    pc: [
      'You see only the qualities that the video really has, with their sizes.',
      'The best one is chosen already, so you can also skip this.',
    ],
    phone: [
      'You see only the qualities that the video really has, with their sizes.',
      'The one that plays anywhere is chosen already, because many phones cannot play the best one well.',
    ],
  },
  {
    name: 'Press Download',
    pc: [
      'The yellow line shows how far it is. The file goes to your Downloads folder.',
      hasOn('windows', 'background')
        ? 'You can close the window and let Grabmux keep running beside the clock.'
        : 'Leave the window open until the end, also behind others.',
    ],
    phone: [
      'The yellow line shows how far it is. The file goes to the folder Grabmux in your Downloads.',
      'It goes on while you use other apps or turn the screen off.',
    ],
  },
]

const APPS = {
  pc: {
    first: 'The first screen of Grabmux on a PC with a pasted link',
    panel:
      'The panel of a video on a PC with its picture, its qualities with their sizes, and the Download button',
    panelSize: { width: 600, height: 1009 },
    downloading:
      'Grabmux on a PC while it downloads a video by NASA. The picture gets its colours back from left to right, and below it stand the percentage, the speed and the time left. Beside it are the videos that come next.',
    picture: { width: 900, height: 507 },
  },
  phone: {
    first: 'The first screen of Grabmux on a phone with the Paste button at the bottom',
    panel: 'The panel of a video on a phone with its qualities and the Download button',
    panelSize: { width: 640, height: 1302 },
    downloading: 'Grabmux on a phone while it downloads the same video',
    picture: { width: 640, height: 362 },
  },
} as const

const start = (name: string) => `/pictures/start/${name}.webp`

/** One app with its three screens on top of each other. home.css shows the one of the chosen step. */
function Screens({ app }: { app: keyof typeof APPS }) {
  const { first, panel, panelSize, downloading, picture } = APPS[app]
  return (
    <div className={`win ${app}`}>
      <div className="scene s1">
        <ScreenPicture app={app} screen="first" alt={first} />
        {app === 'pc' && (
          <span className="link" aria-hidden="true">
            https://www.youtube.com/watch?v=sample_0001
          </span>
        )}
      </div>
      <div className="scene s2">
        <ScreenPicture app={app} screen="saved" alt="" />
      </div>
      <div className="shade" />
      <div className="panel">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcSet={start(`${app}-panel-d`)} />
          <img src={start(`${app}-panel-l`)} {...panelSize} alt={panel} loading="lazy" />
        </picture>
      </div>
      <div className="scene s3">
        <ScreenPicture app={app} screen="downloading" alt={downloading} />
        <div className="dl" aria-hidden="true">
          <img src={start(`${app}-lit`)} {...picture} alt="" loading="lazy" />
          <img src={start(`${app}-dim`)} {...picture} alt="" loading="lazy" className="dim" />
          <i />
        </div>
        <b className="far" aria-hidden="true" />
        <b className="far" aria-hidden="true" />
        {app === 'phone' && <i className="line" aria-hidden="true" />}
      </div>
    </div>
  )
}

/**
 * How the app is used, on a PC or on a phone. The choices are radio buttons, and home.css shows the
 * words and pictures of the chosen ones, so it works without a script. The script only chooses the phone on a narrow screen.
 */
export function ThreeSteps() {
  return (
    <section className="how wrap" id="three-steps">
      <div className="how-top">
        <h2>In the app, it takes three steps</h2>
        <fieldset className="switch">
          <legend className="sr-only">Show the app for</legend>
          <label>
            <input type="radio" name="app" id="app-pc" defaultChecked />
            PC
          </label>
          <label>
            <input type="radio" name="app" id="app-phone" />
            Phone
          </label>
        </fieldset>
      </div>
      <div className="grid-steps">
        <div className="stage">
          <Screens app="pc" />
          <Screens app="phone" />
        </div>
        <fieldset className="steps">
          <legend className="sr-only">Show the step</legend>
          {STEPS.map(({ name, ...texts }, place) => (
            <div key={name} className="step">
              <label>
                <input
                  type="radio"
                  name="step"
                  id={`step-${place + 1}`}
                  aria-describedby={`about-step-${place + 1}`}
                  defaultChecked={place === 0}
                />
                {name}
              </label>
              <div id={`about-step-${place + 1}`}>
                {(['pc', 'phone'] as const).map((app) => (
                  <div key={app} className={`on-${app}`}>
                    <p>{texts[app][0]}</p>
                    <p className="soft">{texts[app][1]}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </fieldset>
      </div>
    </section>
  )
}
