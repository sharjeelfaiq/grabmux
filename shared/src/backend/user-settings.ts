import type { RequestInput, Settings, SettingsReply } from '@shared/api'
import { checkVideoLink } from '@shared/video-link'
import { saveFolderExists } from '@platform/saving'
import type { BackendOptions } from './options'

type SettingsOptions = Pick<
  BackendOptions,
  'settings' | 'applyTheme' | 'applyCopiedLinks' | 'pickFolder'
>

export const withFolderState = async (settings: Settings): Promise<SettingsReply> => ({
  ...settings,
  saveFolderFound: await saveFolderExists(settings.saveFolder),
})

/** Saves settings, and changes at once what is visible outside the page. */
export function changeSettings(
  { settings: store, applyTheme, applyCopiedLinks }: SettingsOptions,
  input: RequestInput<'settings:set'>,
): Promise<SettingsReply> {
  const settings = store.set(input)
  applyTheme(settings.theme)
  applyCopiedLinks?.(settings.copiedLinks)
  return withFolderState(settings)
}

export async function chooseSaveFolder({
  settings,
  pickFolder,
}: SettingsOptions): Promise<SettingsReply> {
  const current = settings.get()
  const saveFolder = await pickFolder(current.saveFolder)
  return withFolderState(saveFolder ? settings.set({ saveFolder }) : current)
}

/** The video link that was copied in another app, if it is new and the user wants this. */
export async function takeCopiedLink(
  { settings, readNewCopy }: Pick<BackendOptions, 'settings' | 'readNewCopy'>,
  /** The video that the page shows already. */
  latestVideo: string | undefined,
): Promise<string | null> {
  // The clipboard is private. Without the user's confirmation or against the setting, it is not
  // even read, and anything but a video link is forgotten here.
  const { copiedLinks, noticeRead } = settings.get()
  if (copiedLinks === 'off' || !noticeRead) return null
  const link = checkVideoLink((await readNewCopy()) ?? '')
  return link.ok && link.id !== latestVideo ? link.url : null
}
