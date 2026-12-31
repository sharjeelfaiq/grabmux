import type { DriveFolder, RequestInput, SettingsReply } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { checkVideoLink, cleanLink, linkTo } from '@shared/facts/sites/video-link'
import { checkSaveFolder, driveOf, folderInside, saveFolderExists } from '@platform/saving'
import { applySound } from '@platform/sounds'
import type { SettingsStore } from '@shared/backend/database/settings'
import type { BackendOptions } from '@shared/backend/options'

type SettingsOptions = Pick<
  BackendOptions,
  'settings' | 'applyTheme' | 'applyCopiedLinks' | 'pickFolder' | 'connection'
>

type ClipboardOptions = Pick<BackendOptions, 'settings' | 'readNewCopy' | 'writeClipboard'>

export const withFolderState = async (store: SettingsStore): Promise<SettingsReply> => {
  const settings = store.get()
  return {
    ...settings,
    saveFolderFound: await saveFolderExists(settings.saveFolder),
    saveFolderIsUsual: settings.saveFolder === store.usualSaveFolder,
    saveFolderDrive: await driveOf(settings.saveFolder),
  }
}

/** Saves settings, and changes at once what is visible outside the page. */
export async function changeSettings(
  { settings: store, applyTheme, applyCopiedLinks, connection }: SettingsOptions,
  input: RequestInput<'settings:set'>,
): Promise<SettingsReply> {
  const settings = store.set(input)
  applyTheme(settings)
  applyCopiedLinks?.(settings.copiedLinks)
  if (input.notificationSound) await applySound(settings.notificationSound, false)
  await connection.apply()
  // A proxy that cannot be used is not kept as the choice.
  return withFolderState(store)
}

export async function chooseSound(
  { settings }: Pick<SettingsOptions, 'settings'>,
  notificationSound: string,
): Promise<SettingsReply> {
  settings.set({ notificationSound })
  await applySound(notificationSound, true)
  return withFolderState(settings)
}

export async function chooseSaveFolder({
  settings,
  pickFolder,
}: SettingsOptions): Promise<SettingsReply> {
  const saveFolder = await pickFolder(settings.get().saveFolder)
  if (saveFolder) settings.set({ saveFolder })
  return withFolderState(settings)
}

export function resetSaveFolder({ settings }: SettingsOptions): Promise<SettingsReply> {
  settings.set({ saveFolder: settings.usualSaveFolder })
  return withFolderState(settings)
}

/** Only on Windows, where backups go into a folder too. */
export const findDrive = async ({
  backup,
}: Pick<BackendOptions, 'backup'>): Promise<DriveFolder | null> =>
  (await backup?.target?.findDrive()) ?? null

/** In a folder of its own there, so that no video lies between other files of the user. */
export async function saveInDrive({
  settings,
  backup,
}: Pick<BackendOptions, 'settings' | 'backup'>): Promise<SettingsReply> {
  const drive = await findDrive({ backup })
  if (!drive) throw new Error('Google Drive is not there any more')
  settings.set({ saveFolder: await folderInside(drive.folder, APP_NAME) })
  return withFolderState(settings)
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
