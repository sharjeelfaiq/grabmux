import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'

/** Asks in the terminal, where nothing shows while the owner types. */
export async function askPassword(question: string): Promise<string> {
  if (!process.stdin.isTTY) {
    throw new Error('Run this in PowerShell or the Windows Terminal, which can hide a password')
  }
  process.stdout.write(question)
  const nothing = new Writable({ write: (_piece, _kind, done) => done() })
  const lines = createInterface({ input: process.stdin, output: nothing, terminal: true })
  try {
    return await new Promise((resolve, reject) => {
      lines.once('SIGINT', () => reject(new Error('Stopped')))
      lines.question('', resolve)
    })
  } finally {
    lines.close()
    process.stdout.write('\n')
  }
}
