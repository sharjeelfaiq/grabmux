/** The part of Android that the button over other apps needs, for tests to look at and to change. */
export const access = {
  isOn: false,
  /** How often Android's page was opened. */
  opened: 0,
}

export default {
  isOn: () => access.isOn,
  openAccess: async () => void access.opened++,
  turnOff: async () => void (access.isOn = false),
}
