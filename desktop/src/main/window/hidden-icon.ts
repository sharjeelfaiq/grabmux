import { Menu, Tray, type MenuItemConstructorOptions } from 'electron'
import icon from '../../../build/icon.ico?asset'
import type { DownloadEvent, QueueState } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { iconText, mayStart } from './icon-text'

interface Actions {
  /** Of the video that is being saved now. */
  title: () => string | undefined
  open: () => void
  startQueue: () => void
  exit: () => void
}

/**
 * The icon beside the clock, which stays while the window is hidden. Windows 11 puts new ones with
 * the hidden icons, and the user can move it from there.
 */
export class HiddenIcon {
  private readonly tray = new Tray(icon)
  private queue: QueueState | undefined
  private percent: number | null = null
  private text = ''

  constructor(private readonly actions: Actions) {
    this.tray.on('click', actions.open)
    // Made at each press, so it always fits what is going on.
    this.tray.on('right-click', () => this.tray.popUpContextMenu(this.menu()))
    this.describe()
  }

  hear(event: DownloadEvent): void {
    this.percent = event.type === 'progress' ? event.progress.percent : null
    this.describe()
  }

  hearQueue(queue: QueueState): void {
    this.queue = queue
    this.describe()
  }

  /** Windows would keep showing it until the mouse passes over it. */
  remove(): void {
    this.tray.destroy()
  }

  private describe(): void {
    const text = iconText({ title: this.actions.title(), percent: this.percent, queue: this.queue })
    if (text === this.text) return
    this.text = text
    this.tray.setToolTip(text)
  }

  private menu(): Menu {
    const { open, startQueue, exit } = this.actions
    const lines: MenuItemConstructorOptions[] = [{ label: `Open ${APP_NAME}`, click: open }]
    if (mayStart(this.queue)) lines.push({ label: 'Start waiting downloads', click: startQueue })
    lines.push({ type: 'separator' }, { label: `Exit ${APP_NAME}`, click: exit })
    return Menu.buildFromTemplate(lines)
  }
}
