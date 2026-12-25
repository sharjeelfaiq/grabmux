import { EngineStore } from '../../src/engines/engine-store'
import engine from '../../modules/grabmux-engine'
import { runProgram } from '../../src/platform/run-program'

/**
 * How long the parts of reading a video take, without asking YouTube for a video. The script of
 * YouTube's player is a public file. Started by hand, see scripts/emulator/speed.sh.
 */
const SOLVE = `
import json, sys, time, urllib.request
sys.path.insert(0, sys.argv[1])
qjs, cache, isKept = sys.argv[2], sys.argv[3], sys.argv[4] == 'kept'
start = time.time()
import yt_dlp
from yt_dlp.extractor.youtube.jsc._builtin.ejs import EJSBaseJCP
from yt_dlp.extractor.youtube.jsc.provider import (
    JsChallengeRequest, JsChallengeType, NChallengeInput, SigChallengeInput)
EJSBaseJCP._ENABLE_PREPROCESSED_PLAYER_CACHE = isKept
api = urllib.request.urlopen('https://www.youtube.com/iframe_api', timeout=30).read().decode()
player = api.split('player\\\\/')[1].split('\\\\/')[0]
url = f'https://www.youtube.com/s/player/{player}/tv-player-ias.vflset/tv-player-ias.js'
ydl = yt_dlp.YoutubeDL({
    'quiet': True, 'cachedir': cache, 'js_runtimes': {'quickjs': {'path': qjs}}})
ie = ydl.get_info_extractor('Youtube')
ie._real_initialize()
ready = time.time()
answers = list(ie._jsc_director.bulk_solve([
    JsChallengeRequest(JsChallengeType.N, NChallengeInput(url, ['ZdZIqFPQK-Ty8wId'])),
    JsChallengeRequest(JsChallengeType.SIG, SigChallengeInput(url, [''.join(map(chr, range(100)))])),
]))
solved = [json.dumps(answer.output.results) for _, answer in answers]
print(json.dumps({'player': player, 'ready': round(ready - start, 1),
    'solved': round(time.time() - ready, 1), 'answers': solved}))
`

const say = (text: string) => console.log(`DEVICE-SPEED ${text}`)

async function timed(name: string, args: string[]) {
  const { python } = await engine.prepare(false)
  const lines: string[] = []
  const start = Date.now()
  const { code } = await runProgram({ file: python, args, onLine: (line) => lines.push(line) })
    .finished
  say(
    `${name}: ${Date.now() - start} ms, code ${code}, ${lines.slice(-3).join(' | ').slice(0, 900)}`,
  )
}

export async function measureSpeed(): Promise<void> {
  try {
    const { ytDlp, js } = await new EngineStore().prepare()
    const [script = '', file = '', folder = ''] = ytDlp.leadingArgs ?? []
    const options = ['--ignore-config', '--version']
    for (let i = 0; i < 3; i++) await timed('start from its file', [file, ...options])
    for (let i = 0; i < 3; i++) await timed('quick start', [script, file, folder, ...options])
    const cache = `${engine.folders().cache}/speed-cache-${Date.now()}`
    const solve = (place: string, kind: string) => ['-c', SOLVE, place, js.path, cache, kind]
    await timed('player, as before', solve(file, 'not kept'))
    await timed('player, first time', solve(folder, 'kept'))
    for (let i = 0; i < 2; i++) await timed('player, kept', solve(folder, 'kept'))
  } catch (error) {
    say(String(error))
  }
  say('end')
}
