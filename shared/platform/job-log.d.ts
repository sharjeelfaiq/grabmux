/** One text file with everything the programs of one job printed, without private text. */
export declare class JobLog {
  constructor(path: string)
  readonly path: string
  write(line: string): void
  close(): Promise<void>
}
