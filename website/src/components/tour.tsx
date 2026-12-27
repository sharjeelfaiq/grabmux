import type { ReactNode } from 'react'
import { AppPicture, PhonePicture } from '@/components/app-picture'
import { android, hasSites } from '@/lib/site'
import type { Screen } from '@/lib/pictures'

interface Side {
  text: string
  alt: string
}
interface Step {
  screen: Screen
  name: string
  text: string
  pc: Side
  phone: Side
}

const STEPS: Step[] = [
  {
    screen: 'start',
    name: 'Paste the link',
    text: 'Grabmux shows the title, the channel, the length and the picture before it downloads anything.',
    pc: {
      text: 'Copy the link in your browser and paste it.',
      alt: 'The first screen of Grabmux on a PC, with a field for a link and the folder that the video goes to.',
    },
    phone: {
      text: 'Or tap “Share” in the app where you watch the video, and choose Grabmux.',
      alt: 'The first screen of Grabmux on a phone, with the field for a link at the bottom, where a thumb reaches it.',
    },
  },
  {
    screen: 'video',
    name: 'Choose the quality',
    text: 'You see only the qualities that the video really has, with the size where the site gives it.',
    pc: {
      text: 'The best quality is already chosen.',
      alt: hasSites
        ? 'Grabmux on a PC with one video. The choices are its resolutions, plays anywhere and audio only, each with its size.'
        : 'Grabmux on a PC with one video. The choices are best quality, a resolution, plays anywhere and audio only, each with its size.',
    },
    phone: {
      text: '“Plays anywhere” is chosen at first, because many phones cannot play the best quality well.',
      alt: 'Grabmux on a phone with the same video. The choices are 4K, 1080p, 720p and plays anywhere, each with its size.',
    },
  },
  {
    screen: 'downloading',
    name: 'Press Download',
    text: 'You see the percentage, the speed and the time left. Afterwards, open the file or its folder.',
    pc: {
      text: 'The button on the taskbar shows the progress too.',
      alt: 'Grabmux on a PC while it downloads a video. It shows 42 percent, the speed and the time left.',
    },
    phone: {
      text: 'It goes on while you use other apps or turn the screen off. A notification shows how far it is.',
      alt: 'Grabmux on a phone while it downloads the same video. It shows 63 percent, the speed and the time left.',
    },
  },
]

/** Three steps with the real screen of each app. app.css shows the chosen one, without a script. */
export function Tour() {
  return (
    <div className="tour">
      <fieldset className="grid gap-1 rounded-lg bg-background p-1 sm:grid-cols-3">
        <legend className="sr-only">Show the screens of a step</legend>
        {STEPS.map(({ screen, name }, index) => (
          <div key={screen} className="relative">
            <input
              type="radio"
              name="step"
              id={`step-${index + 1}`}
              defaultChecked={index === 0}
              className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-md checked:bg-foreground hover:not-checked:bg-muted"
            />
            <label
              htmlFor={`step-${index + 1}`}
              className="pointer-events-none relative block px-4 py-3 text-[18px] font-semibold peer-checked:text-background sm:text-center"
            >
              {index + 1}. {name}
            </label>
          </div>
        ))}
      </fieldset>
      <div className="mt-8">
        {STEPS.map(({ screen, name, text, pc, phone }, index) => (
          <div key={screen} className="tour-screen">
            {/* The chosen button says it to the eye. */}
            <h3 className="sr-only">
              Step {index + 1}: {name}
            </h3>
            <p className="max-w-[60ch] text-[20px] leading-normal">{text}</p>
            <div
              className={`mt-8 grid gap-x-10 gap-y-10 ${android ? 'md:grid-cols-[minmax(0,1fr)_minmax(0,290px)]' : ''}`}
            >
              <Shown name="On your PC" text={pc.text}>
                <AppPicture screen={screen} alt={pc.alt} />
              </Shown>
              {android && (
                <Shown name="On your phone" text={phone.text}>
                  <PhonePicture screen={screen} alt={phone.alt} />
                </Shown>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function Shown({ name, text, children }: { name: string; text: string; children: ReactNode }) {
  return (
    <div>
      {/* No heading: it stands above each step again. */}
      <p className="text-[21px] leading-snug font-bold tracking-[-0.01em]">{name}</p>
      <p className="mt-1 mb-4 max-w-[56ch] text-muted-foreground md:min-h-[4.7em]">{text}</p>
      {children}
    </div>
  )
}
