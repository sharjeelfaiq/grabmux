import * as fs from 'node:fs'
import { join } from 'node:path'
import type { StatusApp, StatusFile } from '../../modules/grabmux-engine'

/** WhatsApp and its folder, for tests to look at and to change. */
export const whatsapp = {
  installed: ['com.whatsapp'] as StatusApp[],
  /** Without an entry, the user has not chosen the folder. */
  folders: new Map<StatusApp, 'taken-back' | 'missing' | 'failed' | string>(),
  /** What the user chooses in Android's picker, each with the app that was asked for. */
  picks: [] as (string | false | null)[],
  asked: [] as StatusApp[],
}

const TYPES: Record<string, string> = { jpg: 'image/jpeg', mp4: 'video/mp4', opus: 'audio/ogg' }
const typeOf = (name: string) => TYPES[name.split('.').at(-1) ?? ''] ?? 'application/octet-stream'

export const statusEngine = {
  statusApps: async () => whatsapp.installed,
  async listStatuses(app: StatusApp) {
    const folder = whatsapp.folders.get(app)
    if (!folder) return { state: 'not-chosen' }
    if (folder === 'taken-back' || folder === 'missing' || folder === 'failed') {
      return { state: folder }
    }
    const items: StatusFile[] = fs
      .readdirSync(folder)
      .map((name) => {
        const uri = join(folder, name)
        return { uri, name, type: typeOf(name), changedAt: fs.statSync(uri).mtimeMs }
      })
      .filter(({ type }) => /^(image|video)\//.test(type))
      .sort((one, other) => other.changedAt - one.changedAt)
    return { state: 'found', items }
  },
  statusPicture: async (uri: string) =>
    fs.existsSync(uri) ? Buffer.from([0xff, 0xd8, 0xff]).toString('base64') : null,
  async pickStatusFolder(app: StatusApp) {
    whatsapp.asked.push(app)
    const pick = whatsapp.picks.shift() ?? null
    if (typeof pick !== 'string') return pick
    whatsapp.folders.set(app, pick)
    return true
  },
}
