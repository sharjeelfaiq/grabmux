import { requests, type RequestName } from '@shared/api'
import type { Backend } from './backend'

/** Checks a message from the window and answers it. Bad messages are refused. */
export async function answerRequest(
  backend: Backend,
  name: RequestName,
  message: unknown,
): Promise<unknown> {
  const parsed = requests[name].input.safeParse(message)
  if (!parsed.success) throw new Error(`The backend refused a wrong ${name} message`)
  const handler = backend[name] as (input: unknown) => Promise<unknown>
  return handler.call(backend, parsed.data)
}
