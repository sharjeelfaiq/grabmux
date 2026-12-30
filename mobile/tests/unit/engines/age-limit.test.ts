import { AGE_LIMIT } from '@shared/backend/engines/additions/age-limit'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import { hasYtDlp, withYtDlp } from '../../yt-dlp-code'

// The real yt-dlp with a made-up answer. YouTube is not contacted.
const run = hasYtDlp ? it : it.skip

const CHECK = `
import json, sys
sys.path.insert(0, sys.argv[1])
exec(sys.argv[2], {})
from yt_dlp import YoutubeDL
from yt_dlp.extractor.youtube import YoutubeIE
from yt_dlp.extractor.youtube._base import YoutubeBaseInfoExtractor
asked = []

def answer(self, client, video_id, **kwargs):
    asked.append(client)
    return {'videoDetails': {'videoId': video_id}, 'playabilityStatus': {
        'status': 'LOGIN_REQUIRED', 'reason': 'Sign in to confirm your age', 'desktopLegacyAgeGateReason': 1}}

def giving(value):
    return lambda *args, **kwargs: value

YoutubeBaseInfoExtractor._real_initialize = giving(None)
YoutubeIE._extract_player_response = answer
YoutubeIE._download_initial_webpage = giving('')
YoutubeIE._download_ytcfg = YoutubeIE._download_initial_data = giving({})
YoutubeIE._extract_player_url = giving('https://www.youtube.com/s/player/0004de42/player_ias.vflset/en_US/base.js')
YoutubeIE.is_authenticated = sys.argv[3] == 'member'

class Quiet:
    debug = warning = error = giving(None)

try:
    YoutubeDL({'quiet': True, 'logger': Quiet()}).extract_info(
        'https://www.youtube.com/watch?v=kites_00001', download=False)
    said = 'read'
except Exception as error:
    said = str(error)
print(json.dumps([asked, said]))
`

run.each(['guest', 'member'])('takes the first answer of YouTube about the age of a %s', (who) => {
  const others = /embedded|creator/
  const [asked, said] = withYtDlp(CHECK, AGE_LIMIT, who) as [string[], string]
  expect(asked.length).toBeGreaterThan(0)
  expect(asked.join()).not.toMatch(others)
  expect(classifyFailure(said)).toBe('age-check')
  // Without the file it asks others. Once it does not, the file is not needed any more.
  const [before] = withYtDlp(CHECK, '', who) as [string[]]
  expect(before.join()).toMatch(others)
})
