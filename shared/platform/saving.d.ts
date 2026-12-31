import type { FolderCheck } from '@shared/backend/files/folders'
import type { DriveKind } from '@shared/messages/settings'

/**
 * Where partial files go. If this is not the save folder itself, a finished file is copied and
 * not only moved, so for a moment there are two of it.
 */
export declare function workBase(saveFolder: string): string

/** For what is read once and then deleted. The user never sees it in the save folder. */
export declare function tempBase(): string

/** Checks that a download can be saved, before any of it is downloaded. */
export declare function checkSaveFolder(
  folder: string,
  neededBytes: number | null,
  /** Folders that are deleted when Grabmux is updated or uninstalled. */
  ownFolders?: readonly string[],
): Promise<FolderCheck>

/** How much a folder still takes. Null if the device does not say it. */
export declare function freeBytesFor(folder: string): Promise<number | null>

/** False if the drive or card is known to take no file over 4 GB. */
export declare function takesLargeFiles(folder: string): Promise<boolean>

export declare function saveFolderExists(folder: string): Promise<boolean>

/** Whether Google Drive copies this folder, and which kind of folder it is. Android gives apps no such folder. */
export declare function driveOf(folder: string): Promise<DriveKind | null>

/** A folder of this name in the save folder, which is made if it is not there. */
export declare function folderInside(saveFolder: string, name: string): Promise<string>

/** Moves a file into a folder under a free name and never replaces a file. */
export declare function moveWithoutOverwriting(
  source: string,
  folder: string,
  name: string,
  extension: string,
): Promise<string>

/** Takes back a file that was just saved, because the files beside it could not be saved. */
export declare function deleteSaved(file: string): Promise<void>

/** Gives a saved file another date. Fails where the system does not allow it. */
export declare function setFileDate(file: string, date: Date): Promise<void>

/** The name of a saved file, without its ending. */
export declare function savedName(file: string): string

/** Where a saved file is inside the save folder, with "/" between folders, for another device. */
export declare function placeOf(file: string, saveFolder: string): string

/** Where such places are on this device. Nothing says that the files are there. */
export declare function addressesOf(places: string[], saveFolder: string): Promise<string[]>

/** How FFmpeg and FFprobe read a saved file, and what has to go into them for it. */
export declare function openSaved(file: string): { args: string[]; input?: string }

/** Null if the saved file is not there any more. */
export declare function savedBytes(file: string): Promise<number | null>

/** The same for many files, in their order. */
export declare function savedSizes(files: readonly string[]): Promise<(number | null)[]>
