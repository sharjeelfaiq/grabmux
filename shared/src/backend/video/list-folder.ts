import { folderInside } from '@platform/saving'
import { safeFolderName } from './file-name'

/** Where the file of a video from a list goes. */
export interface ListPlace {
  /** The name of the list, which is also the name of the folder. */
  list: string
  /** Written before the title, so that the files stay in the order of the list. */
  number: string | null
}

/** The folder of the list in the save folder. It is made if it is not there. */
export const folderOf = (saveFolder: string, place: ListPlace | undefined): Promise<string> =>
  place
    ? folderInside(saveFolder, safeFolderName(place.list, saveFolder))
    : Promise.resolve(saveFolder)

export const titleIn = (title: string, place: ListPlace | undefined): string =>
  place?.number ? `${place.number} - ${title}` : title
