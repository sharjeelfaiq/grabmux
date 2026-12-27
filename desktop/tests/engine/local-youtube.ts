import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

/** A plugin only for tests. It sends every request for YouTube to this PC instead. */
const REDIRECT = `
import re
from yt_dlp.extractor.common import InfoExtractor

ask = InfoExtractor._request_webpage


def ask_this_pc(self, address, *args, **kwargs):
    if not isinstance(address, str):
        raise Exception('Only plain addresses are expected here')
    # As some sites do with the token of a sign-in.
    self.cache.store('another-site', 'token', 'private-token')
    return ask(self, re.sub(r'^https://[^/]+', 'BASE', address), *args, **kwargs)


InfoExtractor._request_webpage = ask_this_pc
`

/**
 * A player with the parts that yt-dlp looks for. It turns the "n" of a stream around.
 * The filler makes it as large as wanted, and other code can take the place of the turning.
 */
export function playerScript(filler = 0, turn = 'a.split("").reverse().join("")'): string {
  const unused: string[] = []
  for (let i = 0, size = 0; size < filler; i++) {
    const code = `function u${i}(a,b){var c=a.length>>>${i % 7},d=[];for(var e=0;e<b.k${i};e++){if(a[e]&&a[e].q===c)d.push({x:a[e],y:"s${i}",z:b[e]||null});else switch(c){case ${i}:c^=e;break;default:c=(c+${i})%b.w}}return d.map(function(f){return f.x+f.y})}`
    unused.push(code)
    size += code.length
  }
  return `var _yt_player={};(function(g){var window=this;
var config={signatureTimestamp:20800};
class Address{constructor(){this.all=new Map()}get(a){return this.all.get(a)}set(a,b){this.all.set(a,b)}clone(){return this}
turn(){var a=this.get("n");a&&this.set("n",${turn})}}
function start(a,b,c){var d=new Address(a);d.set("alr","yes");c&&d.set(b,encodeURIComponent(decodeURIComponent(c).split("").reverse().join("")));return d}
${unused.join('\n')}
})(_yt_player);`
}

/** What the page of a clip says about it, as deep as YouTube puts it. */
function clipOf(videoId: string) {
  const inside = (names: string, value: object): object =>
    names
      .split(' ')
      .reduceRight((inner, name) => ({ [name]: name === 'commands' ? [inner] : inner }), value)
  const loop = inside(
    'commandExecutorCommand commands openPopupAction popup notificationActionRenderer actionButton buttonRenderer command commandExecutorCommand commands loopCommand',
    { startTimeMs: '1000', endTimeMs: '2500' },
  )
  const contents = [{ clipAttributionRenderer: { onScrubExit: loop } }]
  const section = { content: { clipSectionRenderer: { contents } } }
  return {
    currentVideoEndpoint: { watchEndpoint: { videoId } },
    engagementPanels: [{ engagementPanelSectionListRenderer: section }],
  }
}

export interface LocalYouTube {
  /** The paths that were asked for. */
  requests: string[]
  /** The version of the player that the pages name. */
  player: string
  /** For yt-dlp's option --plugin-dirs, together with Grabmux's own file. */
  redirectTo: (plugins: string) => void
  close: () => void
}

/**
 * Answers like YouTube, for one video, without contacting it. So the real yt-dlp can go
 * through all of its steps.
 */
export async function serveLocalYouTube({
  script = playerScript(),
  delayMs = 0,
  bytesPerSecond = Infinity,
} = {}): Promise<LocalYouTube> {
  const requests: string[] = []
  const answer = (path: string, body: string): string | undefined => {
    const config = {
      INNERTUBE_API_VERSION: 'v1',
      PLAYER_JS_URL: `/s/player/${local.player}/player_ias.vflset/en_US/base.js`,
      STS: 20800,
    }
    const id = 'localvid_01'
    const basics = {
      playabilityStatus: { status: 'OK' },
      videoDetails: { videoId: id, title: 'Local: clip', lengthSeconds: '3', author: 'Local' },
      microformat: { playerMicroformatRenderer: { isUnlisted: false } },
    }
    const stream = (itag: number, mimeType: string, rest: object) => ({
      itag,
      mimeType,
      url: `https://local.invalid/${itag}?n=forwards`,
      approxDurationMs: '3000',
      bitrate: 1000 * itag,
      contentLength: '1000',
      ...rest,
    })
    const picture = { width: 1920, height: 1080, fps: 30, quality: 'hd1080' }
    const sound = { audioQuality: 'AUDIO_QUALITY_MEDIUM', audioSampleRate: '48000' }
    const page = (data: object) => `<script>ytcfg.set(${JSON.stringify(config)});</script>
      ${Object.entries(data)
        .map(([name, value]) => `<script>var ${name} = ${JSON.stringify(value)};</script>`)
        .join('')}`
    if (path === '/watch') {
      // yt-dlp looks at these streams, and at the player that belongs to them, only with a sign-in.
      const streamingData = { adaptiveFormats: [stream(136, 'video/mp4; codecs="avc1"', picture)] }
      const ytInitialPlayerResponse = { ...basics, streamingData }
      return page({ ytInitialPlayerResponse, ytInitialData: { contents: { local: true } } })
    }
    if (path === '/tv') return page({})
    if (path.startsWith('/clip/')) return page({ ytInitialData: clipOf(id) })
    if (path.startsWith('/s/player/')) return script
    if (path !== '/youtubei/v1/player') return undefined
    return JSON.stringify({
      ...basics,
      streamingData: {
        adaptiveFormats: body.includes('TVHTML5')
          ? [
              stream(137, 'video/mp4; codecs="avc1.640028"', picture),
              stream(248, 'video/webm; codecs="vp9"', picture),
              stream(251, 'audio/webm; codecs="opus"', sound),
            ]
          : [],
      },
    })
  }
  const server = createServer((request, response) => {
    const path = (request.url ?? '').split('?')[0] ?? ''
    requests.push(path)
    let body = ''
    request.on('data', (part: Buffer) => (body += part.toString()))
    request.on('end', () => {
      const text = answer(path, body)
      if (text === undefined) return response.writeHead(404).end()
      const wait = delayMs + (1000 * text.length) / bytesPerSecond
      void sleep(wait).then(() => response.end(text))
    })
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const local: LocalYouTube = {
    requests,
    player: '0123abcd',
    redirectTo: (plugins) => {
      const folder = join(plugins, 'test', 'yt_dlp_plugins', 'extractor')
      mkdirSync(folder, { recursive: true })
      writeFileSync(join(folder, 'redirect.py'), REDIRECT.replace('BASE', base))
    },
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
  return local
}
