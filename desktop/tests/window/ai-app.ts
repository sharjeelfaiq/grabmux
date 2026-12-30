import { expect } from '@playwright/test'

interface Reply {
  id: number
  result?: Record<string, unknown>
  error?: { code: number; message: string }
}

/** What a tool answered. */
export interface Answer {
  isError?: boolean
  _meta?: Record<string, unknown>
  content: { type: string; text: string }[]
  structuredContent?: Record<string, unknown>
}

/** Speaks MCP as an AI app does, one line for each message. */
export function aiApp(write: (line: string) => void, output: () => string) {
  let last = 0
  const ask = async (method: string, params: object = {}): Promise<Reply> => {
    const id = ++last
    write(JSON.stringify({ jsonrpc: '2.0', id, method, params }))
    const find = () =>
      output()
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as Reply)
        .find((reply) => reply.id === id)
    await expect.poll(find, { message: method, timeout: 50_000 }).toBeTruthy()
    return find()!
  }
  const call = async (name: string, input: object = {}): Promise<Answer> => {
    const { result, error } = await ask('tools/call', { name, arguments: input })
    if (error) throw new Error(error.message)
    return result as unknown as Answer
  }
  return {
    ask,
    call,
    /** The words of a refusal. */
    refusal: async (name: string, input: object = {}) => {
      const answer = await call(name, input)
      expect(answer).toMatchObject({ isError: true })
      return answer.content[0]!.text
    },
    /** What everyone said first before 2026. */
    greet: async () => {
      const { result } = await ask('initialize', {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'test', version: '1' },
      })
      write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }))
      return result!
    },
  }
}
