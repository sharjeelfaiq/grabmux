// Builds out/command/grabmux.exe from command/grabmux.cs, with the C# compiler that every Windows has,
// and beside it the setup file for Claude.
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildClaudeFile } from './claude-file.ts'
import { buildProgram } from './csharp.ts'

const root = join(import.meta.dirname, '..')
const folder = join(root, 'out', 'command')
mkdirSync(folder, { recursive: true })
const command = join(folder, 'grabmux.exe')
buildProgram(join(root, 'command', 'grabmux.cs'), command)
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  version: string
}
buildClaudeFile(command, join(folder, 'Grabmux.mcpb'), version)
