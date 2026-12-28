import engine from '../../modules/grabmux-engine'
import type { RunOptions } from '@shared/backend/common/running'
import { runProgram } from '../../src/platform/run-program'
import { check, pause, same, test, until } from './harness'

async function run(options: RunOptions) {
  const lines: string[] = []
  const program = runProgram({ ...options, onLine: (line) => lines.push(line) })
  return { ...(await program.finished), lines }
}

test('gets the engine ready, also a second time', async () => {
  const first = await engine.prepare(false)
  same(await engine.prepare(false), first, 'The second answer')
  check((await engine.stat(first.ytDlp))?.isFile, 'yt-dlp is not there')
})

test('runs yt-dlp with Python, QuickJS and FFmpeg', async () => {
  const { python, ytDlp, qjs, ffmpeg } = await engine.prepare(false)
  const start = Date.now()
  const version = await run({ file: python, args: [ytDlp, '--ignore-config', '--version'] })
  same(version.code, 0, 'The exit code')
  check(/^\d{4}\.\d\d\.\d\d$/.test(version.lines.at(-1) ?? ''), version.lines.join('\n'))
  console.log(`DEVICE-INFO yt-dlp answered after ${Date.now() - start} ms`)

  const { lines } = await run({
    file: python,
    args: [
      ...[ytDlp, '--ignore-config', '--verbose', '--no-js-runtimes'],
      ...['--js-runtimes', `quickjs:${qjs}`, '--ffmpeg-location', ffmpeg.replace(/\/[^/]*$/, '')],
      ...['--simulate', 'http://127.0.0.1:9/nothing'],
    ],
  })
  const text = lines.join('\n')
  for (const line of lines.filter((line) => line.startsWith('[debug]')).slice(0, 12)) {
    console.log(`DEVICE-INFO ${line}`)
  }
  check(/JS runtimes: quickjs-2026/.test(text), text)
  check(/exe versions: ffmpeg \S+.*ffprobe/.test(text), text)
  check(/yt_dlp_ejs/.test(text), text)
})

test('trusts the authorities of the phone and nobody else', async () => {
  const { python } = await engine.prepare(false)
  const code = 'import ssl; print(len(ssl.create_default_context().get_ca_certs()))'
  const { lines } = await run({ file: python, args: ['-c', code] })
  check(Number(lines[0]) > 50, `Python knows ${lines[0]} authorities`)
})

test('has every part of Python that yt-dlp needs', async () => {
  const { python } = await engine.prepare(false)
  const modules =
    'ssl, sqlite3, hashlib, lzma, bz2, zlib, ctypes, asyncio, http.cookiejar, xml.etree'
  const { code, lines } = await run({
    file: python,
    args: ['-c', `import ${modules}; print("ok")`],
  })
  same([code, lines], [0, ['ok']], 'The answer')
})

test('passes links on as they are, never to a shell and never as an option', async () => {
  const { python } = await engine.prepare(false)
  const links = ['--exec=id', `a"b'c`, '; id', '$(id)', '`id` && id | id', '-U', 'ä 漢 🎬', '']
  const code = 'import sys, json; print(json.dumps(sys.argv[1:]))'
  const { lines } = await run({ file: python, args: ['-c', code], links })
  same(JSON.parse(lines[0] ?? ''), ['--', ...links], 'What arrived')
})

test('refuses a program that did not come with the app', async () => {
  const { ytDlp } = await engine.prepare(false)
  for (const file of ['/system/bin/sh', ytDlp, `${engine.folders().files}/x`]) {
    const answer = await run({ file, args: [] }).then(
      () => 'started',
      (error: Error) => error.message,
    )
    check(answer.includes('Refusing to run'), `${file}: ${answer}`)
  }
})

test('stops a program and everything it started', async () => {
  const { python, qjs } = await engine.prepare(false)
  const code = `import subprocess, sys; subprocess.Popen([sys.argv[1], "-e", "while (1) {}"]); print("up", flush=True); subprocess.run([sys.argv[1], "-e", "while (1) {}"])`
  let isUp = false
  const program = runProgram({ file: python, args: ['-c', code, qjs], onLine: () => (isUp = true) })
  await until(() => isUp, 'The start')
  await until(async () => (await engine.listPrograms()).length >= 3, 'Three running programs')
  const start = Date.now()
  await program.stop()
  same(await program.finished, { code: null, reason: 'stopped' }, 'The result')
  await until(async () => (await engine.listPrograms()).length === 0, 'The end of all', 2000)
  check(Date.now() - start < 2000, 'It took longer than 2 seconds')
})

test('lets the player of YouTube reach no file, program or network', async () => {
  const { qjs, ytDlp } = await engine.prepare(false)
  const code = `
    const outside = Object.getOwnPropertyNames(globalThis).filter((name) => /^(std|os|require|fetch|bjson)$/.test(name))
    const tries = ['std', 'os', 'bjson', ${JSON.stringify(ytDlp)}].map((name) =>
      import(name).then(() => 'yes', (error) => /could not load module/.test(error) ? 'no' : String(error)))
    Promise.all(tries).then((answers) => console.log([...outside, ...answers].join()))`
  const { lines } = await run({ file: qjs, args: ['-e', code] })
  same(lines, ['no,no,no,no'], 'What it reached')
})

test('ends a program after its time limit', async () => {
  const { qjs } = await engine.prepare(false)
  const { reason, code } = await run({ file: qjs, args: ['-e', 'while (1) {}'], timeLimitMs: 300 })
  same([reason, code], ['time-limit', null], 'The result')
})

test('delivers all lines of a long output in order', async () => {
  const { python } = await engine.prepare(false)
  const code = 'for i in range(20000): print(i)'
  const { lines } = await run({ file: python, args: ['-c', code] })
  check(
    lines.length === 20_000 && lines.every((line, i) => line === String(i)),
    'Lines are missing',
  )
})

test('works with files in its own folder', async () => {
  const folder = `${engine.folders().work}/test ${Date.now()}`
  await engine.makeFolder(`${folder}/a/b`)
  const file = `${folder}/a/b/ä.txt`
  await engine.writeText(file, 'ab', false)
  await engine.writeText(file, 'c\u0000\u0000', true)
  same((await engine.stat(file))?.size, 5, 'The size')
  same(await engine.endOfData(file), 3, 'The end of the data')
  await engine.cut(file, 3)
  same(await engine.readText(file), 'abc', 'The text')
  same(
    await engine.sha256(file),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    'The checksum',
  )
  await engine.copy(file, `${folder}/copy.txt`)
  await engine.move(file, `${folder}/moved.txt`)
  same(await engine.list(folder), ['a', 'copy.txt', 'moved.txt'], 'The list')
  check((await engine.freeBytes(folder)) > 1_000_000, 'No free space')
  await engine.remove(folder)
  same(await engine.stat(folder), null, 'The deleted folder')
  const problem = await engine.readText(file).then(
    () => '',
    (error: Error) => error.message,
  )
  check(problem.includes('ENOENT'), problem)
  await pause(1)
})
