import { Linking, Platform } from 'react-native'

const UNRESTRICTED = 'Open Battery and choose “Unrestricted”.'

/**
 * How to let Grabmux work behind other apps, for the makers that end such work more often than Android
 * itself. The source is in docs/requirements.md.
 */
const STEPS: [makers: RegExp, steps: string[]][] = [
  [
    /samsung/i,
    [
      UNRESTRICTED,
      'In the settings of the phone, open Battery and the limits for the background. Add Grabmux to the apps that never sleep.',
    ],
  ],
  [
    /xiaomi|redmi|poco/i,
    [
      'Open Battery saver and choose “No restrictions”.',
      'Switch on Autostart.',
      'In the list of recent apps, hold Grabmux and lock it.',
    ],
  ],
  [
    /oneplus|oppo|realme/i,
    [
      'Open Battery usage and allow activity in the background.',
      'Allow the automatic start, if it is there.',
      'In the list of recent apps, open the menu of Grabmux and lock it.',
    ],
  ],
  [
    /vivo|iqoo/i,
    [
      'Open Battery and allow use in the background.',
      'Switch on Autostart.',
      'In the list of recent apps, open the menu of Grabmux and lock it.',
    ],
  ],
  [
    /huawei|honor/i,
    [
      'In the settings of the phone, open Battery and App launch.',
      'Choose “Manage manually” for Grabmux and switch on everything there.',
    ],
  ],
]

/** For the maker of this phone. */
export function phoneSteps(maker = makerOfPhone()): string[] {
  return STEPS.find(([makers]) => makers.test(maker))?.[1] ?? [UNRESTRICTED]
}

const makerOfPhone = () => (Platform.OS === 'android' ? Platform.constants.Manufacturer : '')

/** The page of Grabmux in the settings of the phone. */
export const openPhoneSettings = (): void => void Linking.openSettings().catch(() => undefined)
