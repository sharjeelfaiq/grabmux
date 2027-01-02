import * as Clipboard from 'expo-clipboard'
import { useEffect, useState, type ComponentProps, type ComponentType } from 'react'
import { Linking, Text } from 'react-native'
import engine from '../../modules/grabmux-engine'
import type { Web } from '../../src/backend/app-updater'
import { loadApp, loadShare } from '../../src/load-app'
import { ChosenFile } from './chosen-file'
import { useMadeUpSignIn } from './sign-in'
import { runAll } from './harness'
import { DOOR, listenForStrangers } from './sending'
import { SERVER, useLocalVideo } from './local-video'
import { fillDatabase, MANY } from './many-videos'
import { addTalks } from './talks'
import { measureSpeed } from './speed'
import './programs'
import './ffmpeg-parts'
import './streams'
import './packages'
import './backend'
import './faults'
import './backup'
import './parts'
import './exact-start'
import './extras'
import './live'
import './speed-limit'
import './several-pieces'
import './proxy'
import './link-file'
import './reminder'
import './quick-work'
import './saved-files'
import './sums'
import './texts'

/** These addresses start tests instead of the usual app. scripts/emulator opens them. */
const TESTS = 'grabmux://device-tests'
const SPEED = 'grabmux://device-speed'
/** The whole app, but every link shows the clip of the video server. */
const APP_WITH_CLIP = 'grabmux://device-app'

const SEVERAL_LINKS = `https://youtu.be/othervid_01
https://youtu.be/localvid_01
https://example.com/video`

/** The server of the tests has a newer version of this app. */
const OWN_GITHUB: Web = {
  fetch: () => fetch(`${SERVER}/releases`),
  download: (_url, target, maxBytes) => engine.download(`${SERVER}/next.apk`, target, maxBytes),
}

/** Kept, because Android can make the screen again while the app stays. */
let chosen: Promise<ComponentType> | undefined

const withClip = () =>
  useLocalVideo({ isHuge: false, isUnhurried: false }).then((changePrograms) =>
    loadApp({ changePrograms }),
  )

/** Android has opened the app only for the queue, so there is no screen that could choose. */
if (engine.isWoken()) {
  chosen = withClip()
}

/** A shared link opened the app, or the app is open already with the clip of the video server. */
type ShareProps = ComponentProps<ReturnType<typeof loadShare>>
export function ShareOrTests(props: ShareProps) {
  const [Shown, setShown] = useState<ComponentType<ShareProps> | null>(null)
  useEffect(() => {
    chosen ??= withClip()
    void chosen.then(() => setShown(() => loadShare()))
  }, [])
  return Shown && <Shown {...props} />
}

export function AppOrTests() {
  const [Shown, setShown] = useState<ComponentType | null>(null)
  useEffect(() => {
    const choose = async (): Promise<ComponentType> => {
      const address = await Linking.getInitialURL()
      if (address === TESTS) return DeviceTests
      if (address === SPEED) return Speed
      if (address === DOOR) return Listening
      if (address?.startsWith(APP_WITH_CLIP)) {
        const wants = (what: string) => address.includes(what)
        if (wants('chosen')) return ChosenFile
        // Nothing outside the app can fill Android's clipboard, so the test asks for it here.
        if (wants('clipboard')) await Clipboard.setStringAsync(SEVERAL_LINKS)
        if (wants('copied')) await Clipboard.setStringAsync('https://youtu.be/localvid_01')
        if (wants('signin')) await useMadeUpSignIn()
        if (wants('talks')) await addTalks()
        if (wants('many')) fillDatabase()
        return loadApp({
          changePrograms: await useLocalVideo({
            isHuge: wants('huge'),
            isUnhurried: wants('unhurried'),
            hasOtherTitle: wants('second'),
          }),
          ...(wants('many') && { databaseName: MANY }),
          ...(wants('next') && { isRelease: true, web: OWN_GITHUB }),
        })
      }
      return loadApp()
    }
    chosen ??= choose()
    void chosen.then((Chosen) => setShown(() => Chosen))
  }, [])
  return Shown && <Shown />
}

function Speed() {
  const [state, setState] = useState('Measuring')
  useEffect(() => void measureSpeed().finally(() => setState('Measured')), [])
  return <Text style={{ margin: 80 }}>{state}</Text>
}

function Listening() {
  useEffect(() => {
    listenForStrangers().catch((error: unknown) => console.log(`DEVICE-DOOR ${String(error)}`))
  }, [])
  return <Text style={{ margin: 80 }}>Listening</Text>
}

function DeviceTests() {
  const [state, setState] = useState('Testing')
  useEffect(() => void runAll().finally(() => setState('Tested')), [])
  return <Text style={{ margin: 80 }}>{state}</Text>
}
