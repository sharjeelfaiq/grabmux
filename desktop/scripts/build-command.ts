// Builds out/command/grabmux.exe from command/grabmux.cs, with the C# compiler that every Windows has.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { buildProgram } from './csharp.ts'

const root = join(import.meta.dirname, '..')
const folder = join(root, 'out', 'command')
mkdirSync(folder, { recursive: true })
buildProgram(join(root, 'command', 'grabmux.cs'), join(folder, 'grabmux.exe'))
