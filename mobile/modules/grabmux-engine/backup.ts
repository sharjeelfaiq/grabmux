import { requireNativeModule, type NativeModule } from 'expo'

declare class GrabmuxBackup extends NativeModule {
  /** Whether the app of Google Drive is on this phone. */
  hasDrive(): boolean
  /** Opens Google Drive with these files. False if it did not open. Nobody hears what the user does there. */
  toDrive(uris: string[], type: string): Promise<boolean>
  /** Writes the list of a backup where the app that gets its address may read it. */
  writeList(name: string, text: string): Promise<string>
  /** The addresses of the files that the user chooses. Null when they go back. */
  pickFiles(): Promise<string[] | null>
  /** In the same order. Null for what the app that has the file does not say. */
  describe(uris: string[]): Promise<{ name: string | null; bytes: number | null }[]>
  /** Copies a chosen file. One at a time. */
  take(uri: string, to: string): Promise<void>
  /** Ends the copy that is running. */
  stop(): Promise<void>
}

export default requireNativeModule<GrabmuxBackup>('GrabmuxBackup')
