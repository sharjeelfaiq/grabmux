/** The part of Android that the button over other apps needs, for tests to look at and to change. */
export const access = {
  isOn: false,
  /** Android has ended it, although it is still on in the settings. */
  isStuck: false,
  /** How often Android's page was opened. */
  opened: 0,
  installed: [
    { id: 'com.instagram.android', name: 'Instagram' },
    { id: 'com.whatsapp', name: 'WhatsApp' },
  ],
  picked: new Set<string>(),
}

export default {
  isOn: () => access.isOn,
  apps: () => access.installed.map((app) => ({ ...app, isPicked: access.picked.has(app.id) })),
  pick(id: string, isPicked: boolean) {
    if (isPicked) access.picked.add(id)
    else access.picked.delete(id)
  },
  openAccess: async () => void access.opened++,
  async turnOff() {
    if (access.isStuck) return false
    access.isOn = false
    return true
  },
}
