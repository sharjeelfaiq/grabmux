/** The length of a file without the zeros that a sudden end can leave after its data. */
export declare function endOfData(path: string): Promise<number>

/** Copies a large file. A copy that was stopped may stay behind unfinished. */
export declare function copyLargeFile(from: string, to: string, signal: AbortSignal): Promise<void>
