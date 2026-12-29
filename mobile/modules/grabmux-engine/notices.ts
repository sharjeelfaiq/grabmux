/** What the notification of the work says. The same as in WorkService.kt. */
export interface WorkFacts {
  title: string
  text: string
  /** Null when nobody knows how far it is. */
  percent: number | null
  /** Only then is there a line. Otherwise Grabmux waits for something. */
  isMoving: boolean
  /** The words of its buttons, or null without them. */
  pause: string | null
  cancel: string | null
  /** A few letters for the status bar of Android 16, or null when it does not belong there. */
  sign: string | null
}

/** Whether Android has a sign in the status bar for what runs, and whether the user allows it to Grabmux. */
export type SignState = 'missing' | 'refused' | 'allowed'

/** A button of a notification: watch what was saved, or try again what failed. The number is that of its list. */
export type NoticePress = `${'watch' | 'again'} ${number}`

/** The one video that a notification is about. The same as in Notices.kt. */
export interface NoticeVideo {
  id: string
  /** Written as base64. */
  picture: string | null
  press: NoticePress | null
  /** The word of that button. */
  word: string
  /** The saved file, for the button Share. */
  address: string | null
  type: string
}
