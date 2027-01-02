import type { RequestInput, RequestName, Settings } from '@shared/api'
import { choiceOf } from '@shared/facts/video/preset'
import type { QualityChoice } from '@shared/facts/video/quality'
import type { NamedFunction } from '@shared/facts/usage/functions'
import { opens, type Step } from '@shared/facts/usage/steps'
import { FAVOURITES } from '@shared/messages/collections'

/** Requests that only a press on this function sends. */
const OPENS: Partial<Record<RequestName, NamedFunction>> = {
  'search:start': 'search',
  'list:open': 'lists',
  'kept:add': 'follow',
  'kept:show': 'follow',
  'links:open': 'linkFile',
  'links:save': 'linkFile',
  'planned:add': 'streams',
  'download:finish': 'streams',
  'unfinished:save': 'continue',
  'queue:allow-data': 'dataLimit',
  'queue:add-links': 'queue',
  'proxy:save': 'proxy',
  'connection:test': 'proxy',
  'sounds:choose': 'soundChoice',
  'folder:choose': 'saveFolder',
  'folder:reset': 'saveFolder',
  'session:add': 'signIn',
  'backup:save': 'backup',
  'backup:open': 'backup',
  'text:below': 'readText',
  'texts:add': 'searchTexts',
  'send:open': 'send',
  'history:open-several': 'several',
  'remembered:open': 'remembered',
  'remembered:clear': 'remembered',
  'failed:retry': 'notSaved',
  'failed:try-again': 'renewal',
  'engines:check': 'versions',
  'engines:install': 'versions',
  'engines:use-previous': 'versions',
  'engines:use-channel': 'versions',
  'app-update:download': 'versions',
  'ai:copy-setup': 'aiApps',
  'terminal:copy': 'terminal',
  'feedback:open': 'feedback',
  'report:open': 'feedback',
  'friend:copy': 'friend',
}

/** Only which setting was changed, never to what. */
const SETTINGS: Partial<Record<keyof Settings, NamedFunction>> = {
  ...{ defaultQuality: 'quality', defaultContainer: 'quality' },
  ...{ presets: 'presets', defaultPreset: 'presets' },
  ...{ theme: 'theme', wallpaperColours: 'wallpaperColours' },
  ...{ notifications: 'notifications', sounds: 'notifications', statusBar: 'statusBar' },
  ...{ copiedLinks: 'copiedLink', whenClosed: 'background' },
  ...{ onlyFreeConnection: 'dataLimit', speedLimit: 'speed', untestedSites: 'untested' },
  ...{ proxy: 'proxy', onlyIPv4: 'proxy', severalPieces: 'proxy' },
  ...{ renewsItself: 'renewal', aiApps: 'aiApps', aiSavedVideos: 'aiApps' },
  ...{ fileDetails: 'fileDetails', chapters: 'fileDetails' },
  ...{ soundCover: 'fileDetails', videoCover: 'fileDetails' },
  ...{ subtitleLanguages: 'subtitles', subtitleFormat: 'subtitles', embedSubtitles: 'subtitles' },
  ...{ showSubtitles: 'watchSubtitles', watchLanguage: 'watchSubtitles' },
  ...{ subtitleSize: 'watchSubtitles', keepTexts: 'searchTexts' },
  ...{ sponsorParts: 'sponsors', sponsorKinds: 'sponsors' },
  ...{ fileName: 'fileNames', idInName: 'fileNames', fileDate: 'fileNames' },
  ...{ siteFolders: 'fileNames', channelFolders: 'fileNames', listFolders: 'fileNames' },
  shortAlbumNames: 'fileNames',
}

type AnyChoice = Extract<QualityChoice, { kind: 'best' }>
/** Only that something was chosen for a video, never what. */
const CHOICES: Partial<Record<keyof AnyChoice, NamedFunction>> = {
  ...{ sounds: 'soundLanguage', maxMb: 'sizeLimit', part: 'part', split: 'split' },
  ...{ keepsSponsors: 'sponsors', extras: 'extras', name: 'ownName' },
}

/** The functions behind everything that is set here. */
const namesIn = <T extends object>(input: T, names: Partial<Record<keyof T, NamedFunction>>) =>
  (Object.keys(input) as (keyof T)[]).flatMap((key) => {
    const name = names[key]
    return name && input[key] !== undefined && input[key] !== null ? [name] : []
  })

function ofSettings(input: RequestInput<'settings:set'>): Step[] {
  const names = new Set(namesIn(input, SETTINGS))
  // All of them come at once from another device, and nobody has chosen them here.
  return names.size === 1 ? [...names].map(opens) : []
}

const pressed = (quality: QualityChoice): Step => ({
  step: 'download',
  value: quality.kind === 'audio' ? 'sound' : 'video',
})

interface Wish {
  quality: QualityChoice
  subtitles?: unknown
  parts?: unknown
}
/** Later only puts a video into the queue. */
function ofWish({ quality, subtitles, parts }: Wish, isStarted = true): Step[] {
  const names = namesIn(quality as AnyChoice, CHOICES)
  if (parts) names.push('part')
  if (subtitles) names.push('subtitles')
  if (quality.kind === 'audio') names.push('audio')
  return [...names.map(opens), isStarted ? pressed(quality) : opens('queue')]
}

/** What a request of the page says about the way of the person. No words and no names are taken out of it. */
export function stepsOf(
  name: RequestName,
  input: unknown,
  settings: { get: () => Settings },
): Step[] {
  const as = <N extends RequestName>() => input as RequestInput<N>
  switch (name) {
    case 'settings:set':
      return ofSettings(as<'settings:set'>())
    case 'download:start':
      return ofWish(as<'download:start'>())
    case 'queue:add':
      return ofWish(as<'queue:add'>(), as<'queue:add'>().start === true)
    case 'queue:add-post':
      return ofWish(as<'queue:add-post'>(), as<'queue:add-post'>().start)
    case 'queue:add-list':
      return ofWish(as<'queue:add-list'>(), as<'queue:add-list'>().start)
    case 'queue:save-link':
      return [pressed(choiceOf(settings.get()).quality)]
    case 'queue:schedule':
      return as<'queue:schedule'>() ? [opens('startLater')] : []
    case 'collections:change': {
      const wish = as<'collections:change'>()
      // The heart has a step of its own.
      return 'id' in wish && wish.id === FAVOURITES.id ? [] : [opens('collections')]
    }
    case 'website:open':
      return as<'website:open'>().page === 'help' ? [opens('help')] : []
    case 'video:details':
      return as<'video:details'>().goesOn ? [opens('continue')] : []
    default: {
      const opened = OPENS[name]
      return opened ? [opens(opened)] : []
    }
  }
}
