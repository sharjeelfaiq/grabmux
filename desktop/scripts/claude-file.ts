import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * What Claude Desktop needs to know, see github.com/modelcontextprotocol/mcpb. The file brings only the
 * small command along, which starts the Grabmux that is installed.
 */
const manifest = (version: string) => ({
  manifest_version: '0.3',
  name: 'grabmux',
  display_name: 'Grabmux',
  version,
  description: 'Lets Claude find and save public videos with Grabmux on this PC.',
  long_description:
    'It needs Grabmux for Windows from https://grabmux.app. Open Grabmux once, and switch on "Let AI apps save videos" in its settings. Save only videos that you own or have permission to save.',
  author: { name: 'Grabmux', url: 'https://grabmux.app' },
  homepage: 'https://grabmux.app',
  license: 'GPL-3.0-or-later',
  server: {
    type: 'binary',
    entry_point: 'server/grabmux.exe',
    mcp_config: { command: '${__dirname}/server/grabmux.exe', args: ['mcp'] },
  },
  tools_generated: true,
  compatibility: { platforms: ['win32'] },
})

/** Packs the setup file for Claude, which is a ZIP, with the tar that is part of Windows. */
export function buildClaudeFile(command: string, target: string, version: string): void {
  const folder = mkdtempSync(join(tmpdir(), 'grabmux-claude-'))
  try {
    mkdirSync(join(folder, 'server'))
    copyFileSync(command, join(folder, 'server', 'grabmux.exe'))
    writeFileSync(join(folder, 'manifest.json'), `${JSON.stringify(manifest(version), null, 2)}\n`)
    const tar = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe')
    // Never the folder by itself, which Claude's own unpacker takes for a file.
    const files = ['manifest.json', 'server/grabmux.exe']
    execFileSync(tar, ['--format', 'zip', '-cf', target, '-C', folder, ...files], {
      stdio: 'inherit',
    })
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
