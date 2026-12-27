/** One text file with everything the programs of one job printed, without private text. */
export declare class JobLog {
  /** The words of a search are left out of every line. */
  constructor(path: string, words?: string)
  readonly path: string
  write(line: string): void
  close(): Promise<void>
  /** False from the moment in which it is closed. */
  readonly isOpen: boolean
}
