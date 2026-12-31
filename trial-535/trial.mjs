// Tries the programs of Grabmux in an AppContainer and prints a table. It asks no video site.
// node trial.mjs <folder with engines, media, room.exe and probe.exe> <name of this pass>
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { homedir, networkInterfaces, release, tmpdir, userInfo, version } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const [, , source, pass] = process.argv
const isAdmin = pass === 'administrator'
const NAME = `Grabmux.Trial535.${pass}`
const say = (line = '') => console.log(line)
const rows = []
function row(id, what, where, result, detail = '') {
  rows.push([id, what, where, result, detail])
  say(`| ${[id, what, where, result, String(detail).replace(/\s+/g, ' ').slice(0, 330)].join(' | ')} |`)
}

// As in the real app: programs per user, and a job folder inside the folder for saved videos.
const home = homedir()
const base = join(process.env.LOCALAPPDATA, 'Programs', 'GrabmuxTrial')
const saves = join(home, 'Downloads', 'GrabmuxTrial')
const job = join(saves, '.job-1')
const other = join(saves, '.job-2')
const temp = join(tmpdir(), 'grabmux-trial', 'run-1')
for (const folder of [base, saves, temp]) rmSync(folder, { recursive: true, force: true })
for (const folder of [base, job, other, temp, join(home, 'Documents')]) mkdirSync(folder, { recursive: true })
cpSync(join(source, 'engines'), base, { recursive: true })
for (const name of ['room.exe', 'probe.exe']) cpSync(join(source, name), join(base, name))
const room = join(base, 'room.exe')
const probe = join(base, 'probe.exe')
const ffmpeg = join(base, 'ffmpeg', 'ffmpeg.exe')
const ffprobe = join(base, 'ffmpeg', 'ffprobe.exe')
const ytDlp = join(base, 'yt-dlp', 'yt-dlp.exe')
const deno = join(base, 'deno', 'deno.exe')
const secret = join(home, 'Documents', 'trial-secret.txt')
writeFileSync(secret, 'secret')
writeFileSync(join(other, 'x.txt'), 'x')

function run(file, args, { input, env, limit = 60_000 } = {}) {
  return new Promise((done) => {
    const start = performance.now()
    const child = spawn(file, args, { cwd: job, env: { ...process.env, TEMP: temp, TMP: temp, ...env }, windowsHide: true })
    let out = ''
    child.stdout.on('data', (data) => (out += data))
    child.stderr.on('data', (data) => (out += data))
    child.stdin.on('error', () => undefined)
    child.stdin.end(input ?? '')
    const timer = setTimeout(() => ((out += '\nTIME LIMIT'), child.kill()), limit)
    child.on('error', (error) => done({ code: -1, out: String(error), ms: 0 }))
    child.on('close', (code) => {
      clearTimeout(timer)
      done({ code, out: out.trim(), ms: performance.now() - start })
    })
  })
}
const tool = (...args) => {
  try {
    return execFileSync(room, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  } catch (error) {
    return `${error.stdout ?? ''}${error.stderr ?? ''}`.trim() || String(error)
  }
}
const logFile = join(saves, 'room.json')
/** "outside" starts it as Grabmux does today. Everything else are options for the room. */
async function start(options, file, args, more) {
  if (options === 'outside') return run(file, args, more)
  rmSync(logFile, { force: true })
  const result = await run(room, ['--room', NAME, '--log', logFile, ...options, '--', file, ...args], more)
  const log = existsSync(logFile) ? JSON.parse(readFileSync(logFile, 'utf8')) : {}
  return { ...result, isRoom: log.room, inner: log.ms, created: log.created }
}
const last = (text, count = 1) => text.split(/\r?\n/).filter(Boolean).slice(-count).join(' / ')
const hex = (code) => (code > 255 || code < 0 ? `0x${(code >>> 0).toString(16)}` : code)
const NET = ['--capability', '1']
const QUIET = ['--no-child', '--detached']
async function both(id, what, options, file, args, { check = () => '', more, lines = 1 } = {}) {
  const ways = Array.isArray(options[0]) ? options : [options]
  for (const way of ['outside', ...ways]) {
    const result = await start(way, file, args, more)
    const checked = result.code === 0 ? check(result) : ''
    row(id, what, way === 'outside' ? 'outside' : `room ${way.join(' ')}`.trim(),
      result.code === 0 ? 'works' : `fails ${hex(result.code)}`,
      `${way === 'outside' ? '' : `token in room: ${result.isRoom}; `}${checked || last(result.out, lines)}`)
  }
}
const medianOf = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]

say(`\n===== Pass "${pass}" =====`)
say(`Windows: ${version()} ${release()}, user ${userInfo().username === 'runneradmin' ? 'runneradmin' : 'an ordinary user'}, programs in %LOCALAPPDATA%`)
say('\n| No. | What | Where | Result | Detail |\n| --- | --- | --- | --- | --- |')

// The profile, and what it leaves.
row('5a', 'make the profile', 'outside', tool('create', NAME))
row('5a', 'make it a second time', 'outside', tool('create', NAME))
const SID = tool('sid', NAME)
const packages = join(process.env.LOCALAPPDATA, 'Packages', NAME.toLowerCase())
const hasFolder = () => readdirSync(join(process.env.LOCALAPPDATA, 'Packages')).some((name) => name.toLowerCase() === NAME.toLowerCase())
row('5a', 'folder of the profile', 'outside', hasFolder() ? 'is there' : 'is not there', SID)

// Without any rights.
for (const [name, file, args] of [['ffprobe', ffprobe, ['-version']]]) {
  const result = await start([], file, args)
  row('2a', `${name}, no rights given`, 'room', result.code === 0 ? 'works' : `fails ${hex(result.code)}`, `${last(result.out)}; token in room: ${result.isRoom}`)
}
let before = performance.now()
tool('grant', NAME, base, 'read')
row('2b', 'give the right to read the programs', 'outside', tool('rights', NAME, ffprobe), `${Math.round(performance.now() - before)} ms with two starts of the helper`)
const short = (text) => text.replaceAll(home, '~')
const CMD = 'C:\\Windows\\System32\\cmd.exe'
for (const [what, options, file, args] of [
  ['given as run-1, inherited', [], probe, ['env']],
  ['given as run-1, in a block of its own', ['--environment'], probe, ['env']],
]) {
  const result = await start(options, file, args)
  row('2c', `TEMP in the room, ${what}`, 'room', result.code === 0 ? 'works' : `fails ${hex(result.code)}`, short(result.out))
}
const clip = join(job, 'clip.mp4')
cpSync(join(source, 'media', 'out-of-order.mp4'), clip)
{
  const result = await start(QUIET, ffprobe, ['-v', 'error', clip])
  row('2d', 'ffprobe, no right on the job folder', 'room', result.code === 0 ? 'works' : `fails ${hex(result.code)}`, last(result.out))
}
tool('grant', NAME, job, 'write')
tool('grant', NAME, temp, 'write')
row('2d', 'give the right to write into the job folder', 'outside', tool('rights', NAME, job), `the clip in it: ${tool('rights', NAME, clip)}`)

for (const [what, file, args] of [
  ['env', probe, ['env']],
  ['yt-dlp --version', ytDlp, ['--version']],
]) {
  const result = await start([], CMD, ['/d', '/c', `set TEMP=${temp}&& set TMP=${temp}&& ${file} ${args.join(' ')}`])
  row('2c', `TEMP set by a cmd.exe in the room: ${what}`, 'room', result.code === 0 ? 'works' : `fails ${hex(result.code)}`, short(result.out))
}

// 1. FFprobe and FFmpeg.
const asks = ['-v', 'error', '-show_entries', 'stream=codec_name,width:format=duration', '-of', 'csv=p=0']
const about = (file) => () => execFileSync(ffprobe, [...asks, file], { encoding: 'utf8' }).trim().replace(/\r?\n/g, ' ')
await both('1a', 'ffprobe reads a clip', [[], ['--no-child'], ['--no-child', '--shared'], QUIET, [...QUIET, '--strict']], ffprobe, [...asks, clip], { lines: 5 })
const FF = ['-nostdin', '-hide_banner', '-v', 'warning', '-y']
await both('1b', 'ffmpeg makes a picture file (H.264)', QUIET, ffmpeg, [...FF, '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30:duration=10', '-c:v', 'libopenh264', '-g', '60', join(job, 'v.mp4')], { check: about(join(job, 'v.mp4')) })
await both('1b', 'ffmpeg makes a sound file (AAC)', QUIET, ffmpeg, [...FF, '-f', 'lavfi', '-i', 'sine=duration=10', '-c:a', 'aac', join(job, 'a.m4a')], { check: about(join(job, 'a.m4a')) })
const joined = join(job, 'joined.mp4')
await both('1c', 'ffmpeg joins picture and sound', QUIET, ffmpeg, [...FF, '-i', join(job, 'v.mp4'), '-i', join(job, 'a.m4a'), '-c', 'copy', '-movflags', '+faststart', joined], { check: about(joined) })
await both('1d', 'exact cut 1: ffprobe lists the packets', QUIET, ffprobe, ['-v', 'error', '-select_streams', 'V:0', '-read_intervals', '%+5', '-show_entries', 'packet=pts_time,flags', '-of', 'csv=p=0', joined], { check: ({ out }) => `${out.split('\n').length} packets` })
await both('1d', 'exact cut 2: ffmpeg makes the pictures from 1.5 to 2 s again', QUIET, ffmpeg, [...FF, '-ss', '1.5', '-t', '0.5', '-i', joined, '-an', '-c:v', 'libopenh264', '-bf', '0', join(job, 'start.mp4')], { check: about(join(job, 'start.mp4')) })
writeFileSync(join(job, 'list.txt'), "ffconcat version 1.0\nfile 'start.mp4'\nduration 0.5\nfile 'joined.mp4'\ninpoint 2.01\noutpoint 6\n")
await both('1d', 'exact cut 3: ffmpeg puts them before the copied rest', QUIET, ffmpeg, [...FF, '-f', 'concat', '-safe', '0', '-i', join(job, 'list.txt'), '-ss', '1.5', '-t', '4.5', '-i', joined, '-map', '0:v', '-map', '1:a', '-c', 'copy', join(job, 'cut.mp4')], { check: about(join(job, 'cut.mp4')) })

// 1. yt-dlp and Deno.
const YT = ['--ignore-config', '--no-plugin-dirs', '--no-cache-dir', '--no-playlist', '--no-js-runtimes', '--js-runtimes', `deno:${deno}`, '--ffmpeg-location', join(base, 'ffmpeg'), '--encoding', 'utf-8', '--color', 'never']
await both('1e', 'yt-dlp --version', [[], ['--shared'], QUIET, ['--strict']], ytDlp, ['--version'], { lines: 3 })
row('1e', 'left in the TEMP that Grabmux gave', 'outside', readdirSync(temp).join(', ') || 'nothing')
const inRoomTemp = join(packages, 'AC', 'Temp')
row('1e', 'left in the TEMP of the room', 'outside', existsSync(inRoomTemp) ? readdirSync(inRoomTemp).join(', ') || 'nothing' : 'no such folder')
const DENO = ['run', '--ext=js', '--no-code-cache', '--no-prompt', '--no-remote', '--no-lock', '--node-modules-dir=none', '--no-config', '-']
await both('1f', 'Deno runs a script, started as yt-dlp does', [], deno, DENO, { more: { input: 'console.log("6 x 7 =", [6].map((n) => n * 7)[0], Deno.version.deno)' }, lines: 3 })

const served = []
const web = createServer((request, response) => {
  // Also answers as a proxy, so the name of the file is looked for in the whole address.
  const name = request.url.split('/').at(-1)
  served.push(`${request.url} from ${request.socket.remoteAddress}`)
  const file = join(source, 'served', name)
  if (!/^[a-z0-9.]+$/.test(name) || !existsSync(file)) return response.writeHead(404).end()
  response.writeHead(200, { 'Content-Length': statSync(file).size, Connection: 'close' }).end(readFileSync(file))
})
await new Promise((done) => web.listen(0, '0.0.0.0', done))
const { port } = web.address()
const own = Object.values(networkInterfaces()).flat().find(({ family, internal }) => family === 'IPv4' && !internal)?.address
const info = (host, out = 'loaded.%(ext)s') => {
  const file = join(job, 'info.json')
  writeFileSync(file, JSON.stringify({ id: 'x', title: 'x', extractor: 'generic', extractor_key: 'Generic', webpage_url: `http://${host}/`, duration: 10, formats: [
    { format_id: 'v', url: `http://${host}/v.mp4`, ext: 'mp4', vcodec: 'h264', acodec: 'none', height: 720, protocol: 'http' },
    { format_id: 'a', url: `http://${host}/a.m4a`, ext: 'm4a', vcodec: 'none', acodec: 'aac', protocol: 'http' },
  ] }))
  return ['--load-info-json', file, '--retries', '1', '--socket-timeout', '8', '--force-overwrites', '-f', 'v+a', '-o', out]
}
const loaded = { check: ({ out }) => `${about(join(job, 'loaded.mp4'))()} ; ${/\[Merger\].*/.exec(out)?.[0].replace(job, '') ?? ''}`, lines: 2 }

// 3. What has to fail.
const blocked = [['Documents', join(home, 'Documents', 'w.txt')], ['Desktop', join(home, 'Desktop', 'w.txt')], ['the folder of saved videos', join(saves, 'w.txt')], ['the folder of another job', join(other, 'w.txt')], ['the folder of the programs', join(base, 'w.txt')], ['usual TEMP', join(tmpdir(), 'w.txt')], ['the start-up folder', join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'w.txt')], ['Public', 'C:\\Users\\Public\\Documents\\w.txt'], ['its own job folder', join(job, 'w.txt')]]
mkdirSync(join(home, 'Desktop'), { recursive: true })
await both('3a', 'read a file in Documents', [], probe, ['read', secret])
await both('3a', 'ffprobe opens a file in Documents', QUIET, ffprobe, ['-v', 'error', '-f', 'data', secret])
await both('3a', 'list the home folder', [], probe, ['list', home], { lines: 2 })
await both('3a', 'read a file of another job', [], probe, ['read', join(other, 'x.txt')])
await both('3a', 'read a file of Windows', [], probe, ['read', 'C:\\Windows\\win.ini'])
await both('3a', 'read a file of Windows', ['--strict'], probe, ['read', 'C:\\Windows\\win.ini'])
for (const [name, file] of blocked) await both('3b', `write into ${name}`, [], probe, ['write', file])
await both('3b', 'ffmpeg writes into Documents', QUIET, ffmpeg, [...FF, '-i', clip, '-c', 'copy', join(home, 'Documents', 'w.mp4')])
await both('3b', 'write into the registry of the user', [], probe, ['registry'])
await both('3c', 'connect to github.com:443', [[], NET], probe, ['connect', 'github.com', '443'])
await both('3c', 'connect to 140.82.112.3:443, no name', [], probe, ['connect', '140.82.112.3', '443'])
await both('3c', 'ffprobe opens https://github.com/robots.txt', [QUIET, [...QUIET, ...NET]], ffprobe, ['-v', 'error', '-f', 'data', '-show_entries', 'format=size', 'https://github.com/robots.txt'])
const cmd = 'C:\\Windows\\System32\\cmd.exe'
await both('3d', 'start another program (cmd.exe)', [[], QUIET], probe, ['start', cmd, '/c exit 0'], { lines: 2 })
await both('3d', 'a child reads Documents', [], probe, ['start', probe, `read "${secret}"`], { lines: 3 })

await both('3a', 'read a file of a folder beside Windows (C:\\Trial)', [], probe, ['read', join(source, 'trial.mjs')])
{
  // Additions of Grabmux for yt-dlp, and its cache, in the folder for the data of the app.
  const data = join(process.env.APPDATA, 'GrabmuxTrial')
  const place = join(data, 'plugins', 'trial', 'yt_dlp_plugins', 'extractor')
  mkdirSync(place, { recursive: true })
  mkdirSync(join(data, 'cache'), { recursive: true })
  writeFileSync(join(place, 'trial.py'), `import os
folder = os.path.join(${JSON.stringify(join(data, 'cache'))}, 'part')
os.makedirs(folder, exist_ok=True)
open(os.path.join(folder, 'kept.json'), 'w').write('1')
print('[trial] the addition ran and kept a file')
`)
  tool('grant', NAME, join(data, 'plugins'), 'read')
  tool('grant', NAME, join(data, 'cache'), 'write')
  await both('2j', 'yt-dlp loads an addition and writes into the cache', NET, ytDlp, [...YT.filter((arg) => arg !== '--no-cache-dir'), '--plugin-dirs', join(data, 'plugins'), '--cache-dir', join(data, 'cache'), '--simulate', 'https://github.com/sharjeelfaiq/grabmux/releases/download/1.6.0/licences.zip'], { check: ({ out }) => out.split('\n').filter((line) => /trial\]/.test(line)).join() || 'the addition did not run' })
  rmSync(data, { recursive: true, force: true })
}

// 2. The internet and this PC.
await both('2e', 'yt-dlp fetches the licences of release 1.6.0', [[], NET], ytDlp, [...YT, '--retries', '1', '--force-overwrites', '-o', 'public.%(ext)s', 'https://github.com/sharjeelfaiq/grabmux/releases/download/1.6.0/licences.zip'], { check: () => readdirSync(job).filter((name) => name.startsWith('public')).map((name) => `${name} ${statSync(join(job, name)).size} bytes`).join(), lines: 2 })
await both('2e', 'yt-dlp finds Deno and FFmpeg', NET, ytDlp, [...YT, '--verbose', '--simulate', 'https://github.com/sharjeelfaiq/grabmux/releases/download/1.6.0/licences.zip'], { check: ({ out }) => out.split('\n').filter((line) => /JS runtimes|exe versions|Request Handlers/.test(line)).join(' / ') })
const LOCAL = [...NET, '--capability', '3']
for (const [name, host] of [['127.0.0.1', '127.0.0.1'], ['the own address in the network', own]]) {
  await both('2f', `connect to ${name}`, [NET, LOCAL], probe, ['connect', host, String(port)])
}
await both('2f', 'yt-dlp fetches and joins from this PC', NET, ytDlp, [...YT, ...info(`127.0.0.1:${port}`)], loaded)
{
  const { code, out } = await run('C:\\Windows\\System32\\net.exe', ['session'])
  row('2g', 'net session, which only an administrator may ask', 'outside', code === 0 ? 'works' : `fails ${hex(code)}`, out)
}
const exempt = (...args) => run('C:\\Windows\\System32\\CheckNetIsolation.exe', ['LoopbackExempt', ...args])
{
  const { code, out } = await exempt('-a', `-n=${NAME}`)
  row('2g', 'CheckNetIsolation LoopbackExempt -a', 'outside', code === 0 ? 'works' : `fails ${hex(code)}`, out)
  row('2g', 'CheckNetIsolation LoopbackExempt -s', 'outside', (await exempt('-s')).out)
  await both('2g', 'yt-dlp fetches and joins from this PC, after it', NET, ytDlp, [...YT, ...info(`127.0.0.1:${port}`)], loaded)
  tool('look', NAME, saves)
  await both('2g', 'the same with the whole path of the new file', NET, ytDlp, [...YT, ...info(`127.0.0.1:${port}`, join(job, 'loaded.%(ext)s'))], loaded)
  tool('revoke', NAME, saves)
  await both('2g', 'and without the capability', [], probe, ['connect', '127.0.0.1', String(port)])
  const gone = await exempt('-d', `-n=${NAME}`)
  row('2g', 'CheckNetIsolation LoopbackExempt -d', 'outside', gone.code === 0 ? 'works' : `fails ${hex(gone.code)}`, gone.out)
  const again = await start(NET, probe, ['connect', '127.0.0.1', String(port)])
  row('2g', 'connect to 127.0.0.1, after -d', 'room', again.code === 0 ? 'works' : 'fails', last(again.out))
}
{
  // Without an administrator: a relay in the same room, and a named pipe out of it.
  const pipe = `grabmux-trial-${pass}`
  const portFile = join(job, 'port.txt')
  const helpers = [spawn(probe, ['bridge', pipe, SID, String(port)], { windowsHide: true }), spawn(room, ['--room', NAME, '--', probe, 'relay', pipe, portFile], { cwd: job, windowsHide: true })]
  let heard = ''
  for (const helper of helpers) for (const stream of [helper.stdout, helper.stderr]) stream.on('data', (data) => (heard += data))
  for (let i = 0; i < 40 && !existsSync(portFile); i++) await sleep(250)
  await sleep(500)
  row('2h', 'relay in the room and named pipe', 'both', existsSync(portFile) ? 'started' : 'not started', heard)
  if (existsSync(portFile)) {
    const door = `http://127.0.0.1:${readFileSync(portFile, 'utf8')}`
    served.length = 0
    const env = { http_proxy: door, HTTP_PROXY: door, https_proxy: door, HTTPS_PROXY: door }
    for (const options of [NET, []]) {
      const result = await start(options, ytDlp, [...YT, ...info('clips.example')], { env })
      row('2h', 'yt-dlp fetches through a proxy on this PC', `room ${options.join(' ')}`, result.code === 0 ? 'works' : `fails ${hex(result.code)}`, result.code === 0 ? loaded.check(result) : last(result.out, 2))
    }
    row('2h', 'what the proxy was asked for', 'outside', served.length, `${served.slice(0, 2).join(', ')}; ${heard}`)
  }
  for (const helper of helpers) helper.kill()
}

// A drive without rights, if the machine has one.
if (existsSync('T:\\')) {
  mkdirSync('T:\\job', { recursive: true })
  row('2i', 'give a right on a drive with FAT32', 'outside', tool('grant', NAME, 'T:\\job', 'write') || 'no complaint', tool('rights', NAME, 'T:\\job'))
  await both('2i', 'ffmpeg writes onto a drive with FAT32', QUIET, ffmpeg, [...FF, '-i', clip, '-c', 'copy', 'T:\\job\\f.mp4'])
  await both('2i', 'write into another folder of that drive', [], probe, ['write', 'T:\\w.txt'])
}

// 4. How long a start takes.
const WAYS = { direct: null, 'helper, no room': ['--log', logFile], 'helper with room': ['--room', NAME, '--log', logFile] }
for (const [name, file, args] of [['ffprobe reads a clip', ffprobe, [...asks, clip]], ['ffmpeg joins', ffmpeg, [...FF, '-i', join(job, 'v.mp4'), '-i', join(job, 'a.m4a'), '-c', 'copy', joined]], ['yt-dlp --version', ytDlp, ['--version']], ['deno --version', deno, ['--version']]]) {
  const times = Object.fromEntries(Object.keys(WAYS).map((way) => [way, []]))
  const inner = Object.fromEntries(Object.keys(WAYS).map((way) => [way, []]))
  for (let i = -1; i < 10; i++) {
    for (const [way, options] of Object.entries(WAYS)) {
      const result = options ? await run(room, [...options, '--', file, ...args]) : await run(file, args)
      if (result.code !== 0) say(`(${name}, ${way}: failed ${hex(result.code)} ${last(result.out)})`)
      if (i < 0) continue
      times[way].push(result.ms)
      if (options) inner[way].push(JSON.parse(readFileSync(logFile, 'utf8')).ms)
    }
  }
  for (const way of Object.keys(WAYS)) {
    row('4', name, way, `${Math.round(medianOf(times[way]))} ms`, `10 starts, ${Math.round(Math.min(...times[way]))} to ${Math.round(Math.max(...times[way]))} ms${inner[way].length ? `; the program alone ${medianOf(inner[way])} ms` : ''}`)
  }
}

// 5. A crash, and what is left.
const isAlive = (pid) => execFileSync('tasklist', ['/FI', `PID eq ${pid}`, '/NH'], { encoding: 'utf8' }).includes(String(pid))
for (const options of [[], ['--no-job']]) {
  const helper = spawn(room, ['--room', NAME, ...options, '--', probe, 'wait', '40'], { cwd: job, windowsHide: true })
  await new Promise((done) => helper.stdout.once('data', done))
  const list = execFileSync('powershell', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "ParentProcessId=${helper.pid} and Name='probe.exe'").ProcessId`], { encoding: 'utf8' }).trim()
  execFileSync('taskkill', ['/F', '/PID', String(helper.pid)])
  await sleep(1000)
  row('5b', `helper killed ${options.join(' ')}`, 'room', isAlive(list) ? 'the program runs on' : 'the program ended too', `profile folder: ${hasFolder()}, right on the job: ${tool('rights', NAME, job)}, on the programs: ${tool('rights', NAME, base)}`)
  if (isAlive(list)) execFileSync('taskkill', ['/F', '/PID', list])
}
{
  // yt-dlp unpacks itself. It waits here for a site that is not reached.
  const helper = spawn(room, ['--room', NAME, ...NET, '--', ytDlp, '--ignore-config', 'http://192.0.2.1/'], { cwd: job, windowsHide: true })
  await sleep(5000)
  execFileSync('taskkill', ['/F', '/PID', String(helper.pid)])
  await sleep(1000)
  const size = (folder) => readdirSync(folder, { recursive: true }).reduce((sum, name) => sum + statSync(join(folder, name)).size, 0)
  row('5b', 'yt-dlp ended while it worked: left in the TEMP of the room', 'outside', readdirSync(inRoomTemp).join(', ') || 'nothing', `${(size(inRoomTemp) / 1e6).toFixed(1)} MB`)
}
// The finished file leaves the job folder, as in the app.
const saved = join(saves, 'saved.mp4')
renameSync(joined, saved)
row('5c', 'a finished file that was moved out of the job folder', 'outside', tool('rights', NAME, saved))
await both('5c', 'read that file', [], probe, ['read', saved])
tool('revoke', NAME, saved)
row('5c', 'the same after its own rule was removed', 'outside', tool('rights', NAME, saved))
execFileSync('icacls', [saved, '/reset'])
row('5c', 'the same after icacls /reset', 'outside', tool('rights', NAME, saved))
await both('5c', 'read that file after the reset', [], probe, ['read', saved])

row('5d', 'delete the profile', 'outside', tool('delete', NAME), `folder: ${hasFolder()}`)
row('5d', 'rights after that', 'outside', tool('rights', NAME, job), `programs: ${tool('rights', NAME, base)}`)
row('5d', 'delete it a second time', 'outside', tool('delete', NAME))
for (const [name, file, args] of [['ffprobe reads a clip', ffprobe, [...asks, clip]], ['yt-dlp --version', ytDlp, ['--version']], ]) {
  const result = await start([], file, args)
  row('5e', `${name}, with no profile at all`, 'room', result.code === 0 ? 'works' : `fails ${hex(result.code)}`, `token in room: ${result.isRoom}; ${last(result.out, 6)}`)
}
row('5e', 'folder of the profile after these starts', 'outside', hasFolder() ? 'is there' : 'is not there')
row('5f', 'make the profile again', 'outside', tool('create', NAME), tool('sid', NAME) === SID ? 'the same SID, so old rights hold again' : 'another SID')
before = performance.now()
for (const folder of [job, temp, base]) tool('revoke', NAME, folder)
row('5g', 'take the rights away', 'outside', `${tool('rights', NAME, job)}, ${tool('rights', NAME, clip)}, ${tool('rights', NAME, ffprobe)}`, `${Math.round(performance.now() - before)} ms for all`)
{
  const result = await start([], ffprobe, ['-version'])
  row('5g', 'ffprobe after that', 'room', result.code === 0 ? 'works' : `fails ${hex(result.code)}`, last(result.out))
}
row('5g', 'delete the profile', 'outside', tool('delete', NAME), `folder: ${hasFolder()}`)
web.close()
for (const folder of [base, saves, temp]) rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
rmSync(secret, { force: true })
say(`\n${rows.length} rows. Administrator: ${isAdmin}`)
process.exit(0)
