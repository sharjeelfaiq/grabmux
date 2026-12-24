import type { RunOptions, RunningProgram } from '@shared/backend/running'

/** Starts a program directly, never through a shell. */
export declare function runProgram(options: RunOptions): RunningProgram
