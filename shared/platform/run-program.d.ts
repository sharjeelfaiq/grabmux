import type { RunOptions, RunningProgram } from '@shared/backend/common/running'

/** Starts a program directly, never through a shell. */
export declare function runProgram(options: RunOptions): RunningProgram
