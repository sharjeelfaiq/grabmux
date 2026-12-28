import { expect, it, vi } from 'vitest'
import { aiSetup } from '../../../src/main/ai/ai-setup'
import { commandFile } from '../../../src/main/app/command-file'

vi.mock(import('../../../src/main/app/command-file'))
const command = "C:\\Users\\Zo\u00eb O'Neil & Co\\grabmux.exe"

it('names the whole path for each AI app', () => {
  vi.mocked(commandFile).mockReturnValue(command)
  const { desktop, code, cursor, vsCode } = aiSetup(true)
  expect(JSON.parse(desktop)).toEqual({ mcpServers: { grabmux: { command, args: ['mcp'] } } })
  expect(code).toBe(`claude mcp add --scope user grabmux -- "${command}" mcp`)

  const [, config] = /^Start-Process "cursor:\/\/[^"]+&config=([^"&]+)"$/.exec(cursor)!
  const decoded = Buffer.from(decodeURIComponent(config!), 'base64').toString()
  expect(JSON.parse(decoded)).toEqual({ command, args: ['mcp'] })

  // Neither a space nor a quotation mark of the path may end the line too early.
  const [, given] = /^code --add-mcp '([^' ]+)'$/.exec(vsCode)!
  expect(JSON.parse(given!.replaceAll('\\"', '"'))).toEqual({
    ...{ name: 'grabmux', args: ['mcp'] },
    command: command.replaceAll('\\', '/'),
  })
})
