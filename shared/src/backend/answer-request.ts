import { requests, type RequestInput, type RequestName, type RequestOutput } from '@shared/api'

/** One function for each request from the window. */
export type Handlers = {
  [N in RequestName]: RequestInput<N> extends undefined
    ? () => Promise<RequestOutput<N>>
    : (input: RequestInput<N>) => Promise<RequestOutput<N>>
}

/** Checks a message from the window and answers it. Bad messages are refused. */
export async function answerRequest(
  backend: Handlers,
  name: RequestName,
  message: unknown,
): Promise<unknown> {
  const parsed = requests[name].input.safeParse(message)
  if (!parsed.success) throw new Error(`The backend refused a wrong ${name} message`)
  const handler = backend[name] as (input: unknown) => Promise<unknown>
  return handler.call(backend, parsed.data)
}
