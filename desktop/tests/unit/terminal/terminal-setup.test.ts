import { EventEmitter } from 'node:events'
import type { ChildProcess } from 'node:child_process'
import { expect, it } from 'vitest'
import { startPowerShell } from '../../../src/main/app/powershell'
import { terminalSetup } from '../../../src/main/terminal/terminal-setup'

/** A PowerShell that says this. */
const says = (text: string | Error) => {
  const asked: string[] = []
  const start = (script: string) => {
    asked.push(script)
    const program = Object.assign(new EventEmitter(), { stdout: new EventEmitter() })
    setImmediate(() => {
      if (text instanceof Error) program.emit('error', text)
      else program.stdout.emit('data', Buffer.from(text))
      program.emit('close', 0)
    })
    return program as unknown as ChildProcess
  }
  return { start, asked }
}

it('says whether terminals know the command', async () => {
  expect((await terminalSetup(false, says('yes\r\n').start)).isOn).toBe(true)
  expect((await terminalSetup(false, says('no\r\n').start)).isOn).toBe(false)
  expect((await terminalSetup(false, says(new Error('missing')).start)).isOn).toBe(false)
})

it('gives an example, and the line that switches the command on', async () => {
  const { start, asked } = says('no')
  const { example, switchOn } = await terminalSetup(false, start)
  expect(example).toMatch(/^grabmux "https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}"$/)
  expect(switchOn).toMatch(/^& ".+\\command\\grabmux\.exe" --add-to-path$/)
  expect(asked[0]).toMatch(/\$wanted = '.+\\command'/)
})

it('finds a folder in the list of this Windows user, without changing anything', async () => {
  const ask = async (change: (script: string) => string) =>
    (await terminalSetup(false, (script) => startPowerShell(change(script)))).isOn
  expect(await ask((script) => script)).toBe(false)
  const list = "@('C:\\Other', 'c:\\KITES\\command\\')"
  const found = await ask((script) =>
    script
      .replace(/\$wanted = .*/, "$wanted = 'C:\\Kites\\command'")
      .replace(/\$folders = .*/, `$folders = ${list}`),
  )
  expect(found).toBe(true)
}, 30_000)
