import { AppPicture } from '@/components/app-picture'
import { hasSites } from '@/lib/site'
import type { Screen } from '@/lib/pictures'

interface Step {
  screen: Screen
  name: string
  text: string
  alt: string
}

const STEPS: Step[] = [
  {
    screen: 'start',
    name: 'Paste the link',
    text: 'Grabmux shows the title, the channel, the length and the picture before it downloads anything.',
    alt: 'The first screen of Grabmux, with a field for a link and the folder that the video goes to.',
  },
  {
    screen: 'video',
    name: 'Choose the quality',
    text: 'You see only the qualities that the video really has, with the size where YouTube gives it.',
    alt: hasSites
      ? 'Grabmux with one video. The choices are its resolutions, plays anywhere and audio only, each with its size.'
      : 'Grabmux with one video. The choices are best quality, a resolution, plays anywhere and audio only, each with its size.',
  },
  {
    screen: 'downloading',
    name: 'Press Download',
    text: 'You see the percentage, the speed and the time left. Afterwards, open the file or its folder.',
    alt: 'Grabmux while it downloads a video. It shows 42 percent, the speed and the time left.',
  },
]

/** Three steps with the real screen of each. app.css shows the chosen one, without a script. */
export function Tour() {
  return (
    <div className="tour grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:items-center">
      <fieldset className="space-y-2">
        <legend className="sr-only">Show the screen of a step</legend>
        {STEPS.map(({ screen, name, text }, index) => (
          <div key={screen} className="relative">
            <input
              type="radio"
              name="step"
              id={`step-${index + 1}`}
              defaultChecked={index === 0}
              aria-describedby={`step-text-${index + 1}`}
              className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-lg bg-background checked:bg-foreground hover:not-checked:bg-muted-hover"
            />
            <div className="pointer-events-none relative px-5 py-4 text-muted-foreground peer-checked:text-background">
              <label
                htmlFor={`step-${index + 1}`}
                className="block text-[21px] leading-snug font-bold tracking-[-0.01em]"
              >
                {index + 1}. {name}
              </label>
              <p id={`step-text-${index + 1}`} className="mt-1 text-[16px]">
                {text}
              </p>
            </div>
          </div>
        ))}
      </fieldset>
      <div>
        {STEPS.map(({ screen, alt }) => (
          <div key={screen} className="tour-screen">
            <AppPicture screen={screen} alt={alt} />
          </div>
        ))}
      </div>
    </div>
  )
}
