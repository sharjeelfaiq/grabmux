import type { AppFunction } from './function-parts'
import { AFTER_SAVING } from './functions-after'
import { START_AND_SAVE } from './functions-start'

/**
 * Everything that people can do with Grabmux, once and for all places that name it (GM-336). The apps
 * take the names from here. shared/tests/app/functions.test.ts compares it with docs/in-step.md and
 * with what the apps really show.
 */
export const FUNCTIONS = { ...START_AND_SAVE, ...AFTER_SAVING }
export type FunctionId = keyof typeof FUNCTIONS
export const FUNCTION_IDS = Object.keys(FUNCTIONS) as FunctionId[]
export const aboutFunction = (id: FunctionId): AppFunction => FUNCTIONS[id]
