import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

/** It is part of the .NET Framework 4.8, which belongs to Windows 11. */
const compiler = join(
  process.env['SystemRoot'] ?? 'C:\\Windows',
  'Microsoft.NET/Framework64/v4.0.30319/csc.exe',
)

/** Makes a small program for the terminal. Every warning stops it. */
export function buildProgram(source: string, target: string): void {
  const icon = join(import.meta.dirname, '../build/icon.ico')
  const options = ['/nologo', '/target:exe', '/platform:x64', '/optimize+', '/warnaserror+']
  // For JSON.
  options.push('/reference:System.Web.Extensions.dll')
  execFileSync(compiler, [...options, `/win32icon:${icon}`, `/out:${target}`, source], {
    stdio: 'inherit',
  })
}
