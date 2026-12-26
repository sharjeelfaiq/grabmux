import { rewordFailures } from '@shared/failures'
import { words } from '@shared/ui/words'
import Constants from 'expo-constants'
import { registerWorkTask } from './backend/work-notice'
import { startBackend } from './backend/start-backend'
import { askForNotifications } from './store/notification-permission'
import { setSaveStatus } from './store/save-status'

/** What is different on a phone from what the desktop app says. */
function chooseWords(): void {
  words.unfinishedPlace = 'on this phone'
  words.otherDevice = 'PC'
  words.thisDevice = 'phone'
  words.deletedFile = 'It is deleted from this phone, and you cannot bring it back.'
  words.deletedFiles = 'They are deleted from this phone, and you cannot bring them back.'
  words.whileRecording =
    ' You can use other apps meanwhile, but newer versions of Android allow that for only about six hours a day. Keep Grabmux on the screen for a longer recording.'
  words.systemProxy = 'Same as the phone'
  words.untilStart =
    'You can close Grabmux until then. Android lets apps work in the background for about 6 hours a day, so a long queue can stop before its end.'
  words.untilPlanned =
    'You can close Grabmux until then, and a notification shows that it waits. Android may still end it, or stop work in the background after about 6 hours a day.'
  words.untilFollowed =
    'Grabmux can be closed then. Android decides when an app may work in the background, so a look can come late.'
  words.whyMissed =
    'Android did not let Grabmux start by itself, or the phone was switched off or restarted.'
  words.otherConnection = 'switch between Wi-Fi and mobile data. Mobile data can cost money.'
  words.untilReminder = 'You can close Grabmux until then.'
  words.updateReady = '. Android asks you before it installs it.'
  rewordFailures({
    'disk-full': {
      title: 'The phone is full',
      message: 'The download is paused. Free some space, then continue.',
    },
    folder: {
      message:
        'The download is paused. The folder may have been deleted, or its memory card removed. Choose another one, then continue.',
    },
    engine: { message: 'Install Grabmux again to repair it.' },
  })
}

/** Everything that has to be there before the first screen. */
export function start(changes: Partial<Parameters<typeof startBackend>[0]> = {}): void {
  chooseWords()
  registerWorkTask()
  const { client, saveStatus, lookForUpdates } = startBackend({
    version: Constants.expoConfig?.version ?? '0.0.0',
    isRelease: Constants.expoConfig?.extra?.['isRelease'] === true,
    ...changes,
  })
  globalThis.grabmux = {
    ...client,
    // A reminder has no use without notifications.
    remindOfQueue: async (input) => {
      if (input.isWanted) await askForNotifications()
      return client.remindOfQueue(input)
    },
  }
  setSaveStatus(saveStatus)
  // Later, so that it cannot slow the start down.
  setTimeout(lookForUpdates, 5000)
}
