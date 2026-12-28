import { classifyFailure } from '@shared/backend/downloads/classify-failure'
import engine from '../../modules/grabmux-engine'
import { runProgram } from '../../src/platform/run-program'
import { check, same, test } from './harness'

async function python(args: string[]) {
  const { python: file } = await engine.prepare(false)
  const lines: string[] = []
  const program = runProgram({ file, args, onLine: (line) => lines.push(line) })
  return { code: (await program.finished).code, text: lines.join('\n') }
}

const LIBRARIES = ['Cryptodome', 'certifi-phone', 'curl_cffi', 'mutagen']

test('gives yt-dlp its optional packages, also after yt-dlp was replaced', async () => {
  const { ytDlp } = await engine.prepare(false)
  const newer = `${engine.folders().work}/newer/yt-dlp`
  await engine.makeFolder(`${engine.folders().work}/newer`)
  await engine.copy(ytDlp, newer)
  for (const file of [ytDlp, newer]) {
    const args = [file, '--ignore-config', '--verbose', '--simulate', 'http://127.0.0.1:9/nothing']
    const { text } = await python(args)
    const listed = /Optional libraries: (.*)/.exec(text)?.[1] ?? ''
    for (const name of LIBRARIES) check(listed.includes(name), `${name} is not in ${listed}`)
    check(!/broken|unsupported/.test(listed), listed)
    check(/Request Handlers: .*curl_cffi/.test(text), text)
  }
  await engine.remove(`${engine.folders().work}/newer`)
  const { text } = await python([ytDlp, '--ignore-config', '--list-impersonate-targets'])
  const usable = text.split('\n').filter((line) => /curl_cffi\s*$/.test(line))
  check(usable.length > 10 && !text.includes('unavailable'), text)
  console.log(`DEVICE-INFO yt-dlp can look like ${usable.length} browsers`)
})

test('understands how yt-dlp says on Android that it cannot connect', async () => {
  const { ytDlp } = await engine.prepare(false)
  // The first way is Python's own, and the second one is that of curl.
  for (const way of [[], ['--extractor-args', 'generic:impersonate']]) {
    for (const place of ['no-such-place.invalid', '127.0.0.1:9']) {
      const args = ['--ignore-config', '--no-cache-dir', '--simulate', ...way]
      const { text } = await python([ytDlp, ...args, `http://${place}/clip.mp4`])
      same(classifyFailure(text), 'network', text)
    }
  }
})

test('uses the packages for what yt-dlp needs them', async () => {
  const code = `import os, sys, time
from Cryptodome.Cipher import AES, Blowfish, PKCS1_OAEP, PKCS1_v1_5
from Cryptodome.Hash import CMAC, SHA1
from Cryptodome.PublicKey import RSA
key, text = os.urandom(16), os.urandom(4096)
for mode in (AES.MODE_CBC, AES.MODE_ECB):
    more = () if mode == AES.MODE_ECB else (key,)
    assert AES.new(key, mode, *more).decrypt(AES.new(key, mode, *more).encrypt(text)) == text
sealed, tag = AES.new(key, AES.MODE_GCM, nonce=key).encrypt_and_digest(text)
assert AES.new(key, AES.MODE_GCM, nonce=key).decrypt_and_verify(sealed, tag) == text
assert len(Blowfish.new(key, Blowfish.MODE_CBC).encrypt(text)) == 4096
assert len(CMAC.new(key, ciphermod=AES).update(text).digest()) == 16
pair = RSA.generate(1024)
assert PKCS1_v1_5.new(pair).decrypt(PKCS1_v1_5.new(pair).encrypt(b"x"), None) == b"x"
assert PKCS1_OAEP.new(pair).decrypt(PKCS1_OAEP.new(pair).encrypt(b"x")) == b"x"
import mutagen.flac, mutagen.id3, mutagen.mp4, mutagen.oggopus, mutagen.oggvorbis
from curl_cffi import requests
sites = ("https://raw.githubusercontent.com/sharjeelfaiq/grabmux/main/README.md", "https://grabmux.app/")
for i in range(8):
    site = sites[i % 2]
    status = requests.get(site, impersonate="chrome").status_code
    # A server itself has a fault for a moment. Everything else counts at once.
    if status < 500:
        break
    time.sleep(5 * i)
print(status)
try:
    requests.get(site, impersonate="chrome", verify=sys.argv[1])
    print("trusts everybody")
except requests.exceptions.RequestException as error:
    print("refused")`
  const nothing = `${engine.folders().work}/nobody.pem`
  await engine.makeFolder(engine.folders().work)
  await engine.writeText(nothing, '', false)
  const answer = await python(['-c', code, nothing])
  same([answer.code, answer.text], [0, '200\nrefused'], 'The answer')
  await engine.remove(nothing)
})

test('starts yt-dlp hardly slower with the packages', async () => {
  const { ytDlp } = await engine.prepare(false)
  const times: Record<string, number[]> = { with: [], without: [] }
  for (let i = 0; i < 4; i++) {
    for (const [kind, options] of [
      ['without', ['-S']],
      ['with', []],
    ] as const) {
      const start = Date.now()
      same((await python([...options, ytDlp, '--ignore-config', '--version'])).code, 0, 'The code')
      times[kind]?.push(Date.now() - start)
    }
  }
  console.log(`DEVICE-INFO ms to start yt-dlp: ${JSON.stringify(times)}`)
  // All of them together, because a single start can be quick by chance.
  const all = (kind: string) => (times[kind] ?? []).reduce((sum, time) => sum + time, 0)
  check(all('with') < all('without') * 2, JSON.stringify(times))
})
