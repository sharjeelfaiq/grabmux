import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { JobLog } from '../../src/main/platform/job-log'
import { hidePrivateText } from '@shared/backend/private-text'
import type { RunOptions } from '@shared/backend/running'
import { runProgram } from '../../src/main/platform/run-program'

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'grabmux-run-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

/** Runs a small Node.js script as the outside program. */
function runScript(script: string, options: Partial<RunOptions> = {}) {
  const file = join(dir, 'script.mjs')
  writeFileSync(file, script)
  const lines: string[] = []
  const program = runProgram({
    file: process.execPath,
    onLine: (line) => lines.push(line),
    cwd: dir,
    ...options,
    args: [file, ...(options.args ?? [])],
  })
  return { program, lines }
}

const isRunning = (pid: number) => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

const waitFor = async (ready: () => boolean) => {
  const end = Date.now() + 5000
  while (!ready()) {
    if (Date.now() > end) throw new Error('Waited too long')
    await new Promise((done) => setTimeout(done, 20))
  }
}

describe('runProgram', () => {
  it.each([
    'https://youtu.be/x" & echo hacked > hacked.txt & "',
    "https://youtu.be/x' | echo hacked > hacked.txt",
    '& calc.exe',
    '| more',
    '%PATH% ^& $(whoami) `whoami`',
    '--exec=calc.exe',
    '-o',
    '--',
    'back\\slash\\" quote',
  ])('passes the link %s as plain text', async (link) => {
    const { program, lines } = runScript('console.log(JSON.stringify(process.argv.slice(2)))', {
      args: ['--safe'],
      links: [link],
    })
    expect(await program.finished).toEqual({ code: 0, reason: 'exited' })
    expect(JSON.parse(lines.join('\n'))).toEqual(['--safe', '--', link])
    expect(existsSync(join(dir, 'hacked.txt'))).toBe(false)
  })

  it('refuses scripts and names without a full path', () => {
    expect(() => runProgram({ file: 'C:\\tool.bat', args: [] })).toThrow('.exe')
    expect(() => runProgram({ file: 'yt-dlp.exe', args: [] })).toThrow('full path')
  })

  it('reports lines while running, the exit code and a complete log', async () => {
    const log = new JobLog(join(dir, 'logs', 'job.log'))
    const { program, lines } = runScript(
      `process.stdout.write('first\\r\\nsec'); process.stdout.write('ond \\u00e9\\u65e5\\n')
       console.error('problem'); process.stdout.write('no line end'); process.exitCode = 3`,
      { log },
    )
    expect(await program.finished).toEqual({ code: 3, reason: 'exited' })
    expect(lines).toHaveLength(4)
    expect(lines).toEqual(
      expect.arrayContaining(['first', 'second \u00e9\u65e5', 'problem', 'no line end']),
    )
    await log.close()
    const text = readFileSync(log.path, 'utf8')
    for (const line of lines) expect(text).toContain(line)
    expect(text).toContain('exited, code 3')
  })

  it('stops the program and everything it started', async () => {
    const { program, lines } = runScript(
      `import { spawn } from 'node:child_process'
       const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })
       console.log(child.pid); setInterval(() => {}, 1000)`,
    )
    await waitFor(() => lines.length > 0)
    const childPid = Number(lines[0])
    expect(isRunning(childPid)).toBe(true)
    await program.stop()
    expect(await program.finished).toEqual({ code: null, reason: 'stopped' })
    await waitFor(() => !isRunning(childPid) && !isRunning(program.pid!))
  })

  it('leaves no temporary files behind, also when the program is stopped', async () => {
    const script = `import { mkdirSync, writeFileSync } from 'node:fs'
       import { tmpdir } from 'node:os'
       mkdirSync(tmpdir() + '/_MEI1'); writeFileSync(tmpdir() + '/_MEI1/python.dll', 'x')
       console.log(tmpdir()); if (process.argv[2] === 'wait') setInterval(() => {}, 1000)`
    const usual = tmpdir()
    const ended = runScript(script)
    await ended.program.finished
    const stopped = runScript(script, { args: ['wait'] })
    await waitFor(() => stopped.lines.length > 0)
    expect(existsSync(join(stopped.lines[0]!, '_MEI1', 'python.dll'))).toBe(true)
    await stopped.program.stop()
    for (const { lines } of [ended, stopped]) {
      expect(lines[0]).not.toBe(usual)
      expect(existsSync(lines[0]!)).toBe(false)
    }
  })

  it('stops a program that takes too long', async () => {
    const { program } = runScript('setInterval(() => {}, 1000)', { timeLimitMs: 300 })
    expect(await program.finished).toEqual({ code: null, reason: 'time-limit' })
  })

  it('reports a program that cannot be started', async () => {
    const program = runProgram({ file: join(dir, 'missing.exe'), args: [] })
    await expect(program.finished).rejects.toThrow('ENOENT')
    await program.stop()
  })
})

it('hides the home folder, stream addresses and searches in logs', () => {
  const search = 'https://www.youtube.com/results?search_query=red%20kites'
  expect(hidePrivateText(`GET "${search}" for red kites`, 'red kites')).toBe(
    'GET "https://www.youtube.com/results?search_query=..." for ...',
  )
  const file = join(homedir(), 'Videos', 'a.mkv')
  const hidden = '%USERPROFILE%'
  expect(hidePrivateText(`saved ${file}`)).toBe(`saved ${join(hidden, 'Videos', 'a.mkv')}`)
  expect(hidePrivateText(JSON.stringify([file]))).toBe(
    JSON.stringify([join(hidden, 'Videos', 'a.mkv')]),
  )
  const stream = 'https://rr1---sn-x.googlevideo.com/videoplayback?ip=203.0.113.7&id=1'
  expect(hidePrivateText(`[debug] Invoking http downloader on "${stream}"`)).toBe(
    '[debug] Invoking http downloader on "https://rr1---sn-x.googlevideo.com/..."',
  )
})
