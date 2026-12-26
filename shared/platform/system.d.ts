/** As it is called in messages. */
export declare const SYSTEM: 'Windows' | 'Android'

/** What downloads wait for when they must not cost data. */
export declare const CONNECTION: string

/** What yt-dlp calls the program that runs JavaScript for it. */
export declare const JS_RUNTIME: 'deno' | 'quickjs'

/** How long before the start of a stream the device stays awake. */
export declare const AWAKE_BEFORE_MS: number

/** How long a file name may be in this folder, measured with nameLength. */
export declare function nameRoom(folder: string): number
export declare function nameLength(text: string): number

/** In small hexadecimal letters. */
export declare function sha256(text: string): Promise<string>

/** Hides the user's name where it is a part of a path. */
export declare function hideHome(line: string): string
