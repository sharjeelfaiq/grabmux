import { DownloadButtons } from '@/components/download-buttons'
import { SENTENCE } from '@/lib/site'

const STILL = { width: 1000, height: 700 }

const PARTS = [
  {
    title: 'You paste one link',
    text: 'Grabmux finds the video behind it, and shows its title, its picture and its qualities.',
    alt: 'A link, from which two yellow lines begin',
  },
  {
    title: 'Picture and sound come apart',
    text: 'YouTube and many other sites keep their best picture and their best sound separately. Grabmux downloads both.',
    alt: 'One line with the pictures of the video, and one with the wave of its sound',
  },
  {
    title: 'Grabmux makes them one file',
    text: 'It joins them and converts nothing, so the file holds exactly what the site sent.',
    alt: 'The two lines join, and each picture lies on its sound',
  },
  {
    title: 'Then it is on your PC or phone',
    text: 'Before it says that a video is saved, Grabmux checks the file for picture, sound and length.',
    alt: 'Grabmux on a phone and on a PC while it saves the video',
  },
]

/**
 * The first picture is in view at once, so it comes before all others. It also stands where the scene
 * will be until that has drawn the same view. The others come when the reader is near them.
 */
const Still = ({ place, alt }: { place: number; alt: string }) => (
  <picture className="still">
    <source
      media="(prefers-color-scheme: dark)"
      srcSet={`/pictures/start/still-${place}-d.webp`}
      {...STILL}
    />
    <img
      src={`/pictures/start/still-${place}-l.webp`}
      {...STILL}
      alt={alt}
      {...(place === 0 ? { fetchPriority: 'high' } : { loading: 'lazy' })}
    />
  </picture>
)

/**
 * What Grabmux does, told by the two lines of its logo (GM-266). A script draws it as a scene that
 * follows the scrolling, see src/script/story.ts. Without it, or where less motion is wanted, still
 * pictures of the same scene stand beside the same words.
 */
export function Story() {
  return (
    <section className="story" id="story" aria-label="What Grabmux does">
      <a href="#three-steps" className="skip-story">
        Skip the story
      </a>
      <div className="view">
        <canvas aria-hidden="true" />
        <div className="cap first" data-on="">
          <div className="copy">
            <h1>Save public videos on your PC and on your phone</h1>
            <p className="lead">{SENTENCE}</p>
            <DownloadButtons />
            <p className="fine">Paste a link and get one file. No account and no ads.</p>
          </div>
          <Still
            place={0}
            alt="Two yellow lines come from a link. One carries pictures and the other the sound. They join and run into Grabmux on a PC and a phone."
          />
        </div>
        {PARTS.map(({ title, text, alt }, place) => (
          <div key={title} className="cap">
            <div className="copy">
              <h2>{title}</h2>
              <p>{text}</p>
              {place === PARTS.length - 1 && (
                <p className="now" aria-hidden="true">
                  <b>0%</b> <span>Downloading the video</span>
                </p>
              )}
            </div>
            <Still place={place + 1} alt={alt} />
          </div>
        ))}
      </div>
    </section>
  )
}
