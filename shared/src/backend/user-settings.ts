import type { RequestInput, Settings, SettingsReply } from '@shared/api'
import { checkVideoLink, cleanLink, linkTo } from '@shared/video-link'
import { checkSaveFolder, saveFolderExists } from '@platform/saving'
import type { BackendOptions } from './options'

type SettingsOptions = Pick<
  BackendOptions,
  'settings' | 'applyTheme' | 'applyCopiedLinks' | 'pickFolder' | 'connection'
>

type ClipboardOptions = Pick<BackendOptions, 'settings' | 'readNewCopy' | 'writeClipboard'>

export const withFolderState = async (settings: Settings): Promise<SettingsReply> => ({
  ...settings,
  saveFolderFound: await saveFolderExists(settings.saveFolder),
})

/** Saves settings, and changes at once what is visible outside the page. */
export async function changeSettings(
  { settings: store, applyTheme, applyCopiedLinks, connection }: SettingsOptions,
  input: RequestInput<'settings:set'>,
): Promise<SettingsReply> {
  const settings = store.set(input)
  applyTheme(settings.theme)
  applyCopiedLinks?.(settings.copiedLinks)
  await connection.apply()
  // A proxy that cannot be used is not kept as the choice.
  return withFolderState(store.get())
}

export async function chooseSaveFolder({
  settings,
  pickFolder,
}: SettingsOptions): Promise<SettingsReply> {
  const current = settings.get()
  const saveFolder = await pickFolder(current.saveFolder)
  return withFolderState(saveFolder ? settings.set({ saveFolder }) : current)
}

/** What is wrong with the save folder for this much, or nothing. */
export async function spaceProblem(
  { settings, ownFolders }: Pick<BackendOptions, 'settings' | 'ownFolders'>,
  bytes: number,
): Promise<string | null> {
  const check = await checkSaveFolder(settings.get().saveFolder, bytes, ownFolders)
  return check.ok ? null : check.message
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
  const text = await readNewCopy()
  if (text === null || text === settings.copiedByGrabmux) return null
  settings.copiedByGrabmux = null
  const video = checkVideoLink(text)
  return video.ok && video.id === latestVideo ? null : (cleanLink(text) ?? null)
}

/** Copies the link of a saved video. Grabmux does not offer it as a new one. */
export async function copyLink(
  { settings, writeClipboard, readNewCopy }: ClipboardOptions,
  videoId: string,
): Promise<string | null> {
  try {
    const link = linkTo(videoId)
    settings.copiedByGrabmux = link
    await writeClipboard(link)
    // From here on it is an old one.
    await readNewCopy().catch(() => null)
    return null
  } catch {
    return 'The link could not be copied. Try again.'
  }
}
