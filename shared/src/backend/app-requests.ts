import { DOWNLOAD_PAGE } from '@shared/app-info'
import { FOR_A_FRIEND } from '@shared/facts/app/for-a-friend'
import { MAX_CLIPBOARD } from '@shared/api'
import { describeApp, openLicence } from '@shared/backend/app/about'
import { lookAtSounds } from '@platform/sounds'
import type { Handlers, Heard } from './answer-request'
import { Backups } from '@shared/backend/settings/backups'
import { forgetBotCheck } from '@shared/backend/sign-in/bot-checks'
import { Guide } from '@shared/backend/guide/guide'
import { getHealth, healthReport } from '@shared/backend/problems/health'
import { openLinkFile, saveLinks, takeLinkFile } from '@shared/backend/saved/link-files'
import { openLink, openPage } from '@shared/backend/app/open-page'
import type { BackendOptions, ChosenFile } from './options'
import { pictureAt } from '@shared/backend/saved/picture-at'
import { renameSaved } from '@shared/backend/saved/rename-saved'
import type { KeepTexts } from '@shared/backend/text/keep-texts'
import { SavedSubtitles } from '@shared/backend/text/saved-subtitles'
import {
  searchBelow,
  searchSaved,
  searchTexts,
  type FoundVideo,
} from '@shared/backend/text/search-texts'
import type { VideoTexts } from '@shared/backend/text/video-texts'
import {
  addSession,
  deleteChosenFile,
  deleteSession,
  sessionState,
} from '@shared/backend/sign-in/session-requests'
import {
  chooseSaveFolder,
  chooseSound,
  copyLink,
  spaceProblem,
  resetSaveFolder,
  withFolderState,
} from '@shared/backend/settings/user-settings'

type Answer<N extends keyof Handlers> = Handlers[N]

/** Answers the requests that need nothing or little of what is being read or saved. */
export abstract class AppRequests {
  abstract readonly texts: VideoTexts
  abstract readonly keeping: KeepTexts
  private readonly backups: Backups
  private readonly guide: Guide
  private readonly subtitles: SavedSubtitles
  /** The file with the sign-in that was just added, until it is deleted. */
  private signInFile: ChosenFile | null = null

  constructor(protected readonly options: BackendOptions) {
    this.guide = new Guide(options)
    this.backups = new Backups(options)
    this.subtitles = new SavedSubtitles(options)
  }

  'link:take': Answer<'link:take'> = async () => {
    const link = this.options.takeLink()
    // Whoever shares a link knows how.
    if (link !== null) this.guide.end(['share'])
    return link
  }
  'link:copy': Answer<'link:copy'> = ({ videoId }) => copyLink(this.options, videoId)
  'links:open': Answer<'links:open'> = () => openLinkFile(this.options)
  'links:take': Answer<'links:take'> = () => takeLinkFile(this.options)
  'links:save': Answer<'links:save'> = ({ from }) => saveLinks(this.options, from)
  'clipboard:read': Answer<'clipboard:read'> = async () =>
    (await this.options.readClipboard()).slice(0, MAX_CLIPBOARD)
  'settings:get': Answer<'settings:get'> = async () => withFolderState(this.options.settings)
  'sounds:look': Answer<'sounds:look'> = () => lookAtSounds()
  'sounds:choose': Answer<'sounds:choose'> = ({ choice }) => chooseSound(this.options, choice)
  'folder:choose': Answer<'folder:choose'> = () => chooseSaveFolder(this.options)
  'folder:reset': Answer<'folder:reset'> = () => resetSaveFolder(this.options)
  'list:space': Answer<'list:space'> = ({ bytes }) => spaceProblem(this.options, bytes)

  'engines:get': Answer<'engines:get'> = () =>
    this.options.renewal.tell(this.options.updates.status())
  'engines:check': Answer<'engines:check'> = () => this.options.renewal.check()
  'engines:install': Answer<'engines:install'> = () =>
    this.options.renewal.tell(this.options.updates.install())
  'engines:use-previous': Answer<'engines:use-previous'> = ({ name }) =>
    this.options.renewal.usePrevious(name)
  'engines:use-channel': Answer<'engines:use-channel'> = ({ channel }) =>
    this.options.renewal.tell(this.options.updates.useChannel(channel))

  'app-update:get': Answer<'app-update:get'> = async () => this.options.appUpdates.status()
  'app-update:check': Answer<'app-update:check'> = () => this.options.appUpdates.check()
  'app-update:download': Answer<'app-update:download'> = () => this.options.appUpdates.download()

  'session:get': Answer<'session:get'> = () => sessionState(this.options)
  'session:add': Answer<'session:add'> = async ({ site }) => {
    const { reply, file } = await addSession(this.options, site)
    this.signInFile = file
    if (reply.isAdded) forgetBotCheck(this.options, site)
    return reply
  }
  'session:delete-file': Answer<'session:delete-file'> = () => {
    const file = this.signInFile
    this.signInFile = null
    return deleteChosenFile(file)
  }
  'session:delete': Answer<'session:delete'> = ({ site }) => deleteSession(this.options, site)
  'session:open-extension': Answer<'session:open-extension'> = ({ browser }) =>
    openPage(this.options, browser)

  'proxy:get': Answer<'proxy:get'> = () => this.options.connection.get()
  'proxy:save': Answer<'proxy:save'> = (proxy) => this.options.connection.save(proxy)
  'proxy:delete': Answer<'proxy:delete'> = () => this.options.connection.delete()
  'connection:test': Answer<'connection:test'> = () => this.options.connection.test()

  'bot-check:forget': Answer<'bot-check:forget'> = async ({ site }) => {
    forgetBotCheck(this.options, site)
    return null
  }

  'sponsors:find': Answer<'sponsors:find'> = (video) =>
    this.options.sponsorBlock.find(this.options.settings.get(), video)

  'history:rename': Answer<'history:rename'> = (input) => renameSaved(this.options, input)
  'history:place': Answer<'history:place'> = async ({ id, place }) => {
    this.options.history.setPlace(id, place)
    return null
  }
  'subtitles:saved': Answer<'subtitles:saved'> = (input) => this.subtitles.list(input)
  'subtitles:lines': Answer<'subtitles:lines'> = (input) => this.subtitles.lines(input)
  'text:get': Answer<'text:get'> = (input) => this.texts.getForPage(input)
  'text:below': Answer<'text:below'> = async ({ videoId }) => this.texts.description(videoId)
  'text:open-link': Answer<'text:open-link'> = ({ address }) => openLink(this.options, address)
  'text:stop': Answer<'text:stop'> = async () => {
    this.texts.stop()
    return null
  }
  'text:copy': Answer<'text:copy'> = (input) => this.texts.copy(input)
  'text:save': Answer<'text:save'> = (input) => this.texts.save(input)
  findSaved = (words: string, most?: number): FoundVideo[] => searchSaved(this.options, words, most)
  pictureAt = (videoId: string, seconds: number) => pictureAt(this.options, videoId, seconds)
  'texts:find': Answer<'texts:find'> = async ({ words }) => searchTexts(this.options, words)
  'texts:find-below': Answer<'texts:find-below'> = async ({ words }) =>
    searchBelow(this.options, words)
  'texts:state': Answer<'texts:state'> = async () => this.keeping.state()
  'texts:add': Answer<'texts:add'> = async () => {
    this.keeping.add()
    return this.keeping.state()
  }
  'texts:stop': Answer<'texts:stop'> = async () => {
    this.keeping.stop()
    return this.keeping.state()
  }
  'texts:delete': Answer<'texts:delete'> = async () => {
    this.keeping.delete()
    return this.keeping.state()
  }
  'collections:get': Answer<'collections:get'> = async () => this.options.history.collections.list()
  'collections:change': Answer<'collections:change'> = async (wish) =>
    this.options.history.collections.change(wish)

  'backup:save': Answer<'backup:save'> = (input) => this.backups.save(input)
  'backup:open': Answer<'backup:open'> = () => this.backups.open()
  'backup:add-videos': Answer<'backup:add-videos'> = () => this.backups.addVideos()

  'ai:setup': Answer<'ai:setup'> = async () => this.options.aiSetup ?? null
  'ai:copy-setup': Answer<'ai:copy-setup'> = async ({ app }) => {
    const { aiSetup, writeClipboard } = this.options
    if (aiSetup) await writeClipboard(aiSetup[app])
    return null
  }

  'ai:show-file': Answer<'ai:show-file'> = async () => {
    const { aiFile, showInFolder } = this.options
    if (aiFile) showInFolder(aiFile)
    return null
  }
  'ai:activity': Answer<'ai:activity'> = async () => {
    const { settings, aiSaves } = this.options
    const { aiConnectedAt: connectedAt, aiDeeds: deeds } = settings
    return { connectedAt, deeds, saving: aiSaves?.running() ?? 0 }
  }
  'ai:stop-saves': Answer<'ai:stop-saves'> = async () => {
    await this.options.aiSaves?.stop()
    return null
  }

  'terminal:setup': Answer<'terminal:setup'> = async () =>
    (await this.options.terminalSetup?.()) ?? null
  'terminal:copy': Answer<'terminal:copy'> = async ({ line }) => {
    const setup = await this.options.terminalSetup?.()
    if (setup) await this.options.writeClipboard(setup[line])
    return null
  }

  'send:open': Answer<'send:open'> = (input) => this.options.sending.open(input)
  'send:answer': Answer<'send:answer'> = async ({ yes, question }) => {
    this.options.sending.answer(yes, question)
    return null
  }
  'send:close': Answer<'send:close'> = async () => {
    await this.options.sending.close()
    return null
  }
  'send:devices': Answer<'send:devices'> = async () => this.options.sending.devices.list()
  'send:forget': Answer<'send:forget'> = async ({ id }) => this.options.sending.forget(id)

  'guide:note': Answer<'guide:note'> = async (did) => this.guide.note(did)
  'guide:hint': Answer<'guide:hint'> = async () => this.guide.hint()
  'guide:shown': Answer<'guide:shown'> = async ({ id }) => {
    this.guide.shown(id)
    return null
  }
  'guide:end': Answer<'guide:end'> = async ({ id }) => {
    this.guide.end([id])
    return null
  }
  'guide:news': Answer<'guide:news'> = async () => this.guide.news()
  'guide:news-seen': Answer<'guide:news-seen'> = async () => {
    this.guide.newsSeen()
    return null
  }

  heard: Heard = (name, input) => this.options.usage?.heard(name, input)
  'usage:get': Answer<'usage:get'> = async () => this.options.usage?.state() ?? null
  'usage:asked': Answer<'usage:asked'> = async () => {
    this.options.usage?.asked()
    return null
  }
  'usage:answer': Answer<'usage:answer'> = async ({ isYes }) => {
    this.options.usage?.answer(isYes)
    return this['usage:get']()
  }
  'usage:note': Answer<'usage:note'> = async (step) => {
    this.options.usage?.note(step)
    return null
  }

  'about:get': Answer<'about:get'> = () => describeApp(this.options)
  'licence:open': Answer<'licence:open'> = ({ name }) => openLicence(this.options, name)
  'feedback:open': Answer<'feedback:open'> = () => openPage(this.options, 'feedback')
  'website:open': Answer<'website:open'> = ({ page, problem }) =>
    openPage(this.options, page, problem)
  'report:open': Answer<'report:open'> = () => openPage(this.options, 'report')
  'crash:note': Answer<'crash:note'> = async ({ text }) => {
    await this.options.crashes.note('page', text)
    return null
  }
  'health:get': Answer<'health:get'> = () => getHealth(this.options)
  'crash:copy': Answer<'crash:copy'> = async () => {
    await this.options.writeClipboard(await healthReport(this.options))
    return null
  }
  'friend:copy': Answer<'friend:copy'> = async () => {
    await this.options.writeClipboard(FOR_A_FRIEND)
    return null
  }
  'apps:copy-address': Answer<'apps:copy-address'> = async () => {
    await this.options.writeClipboard(DOWNLOAD_PAGE)
    return null
  }
  'outage:get': Answer<'outage:get'> = () => this.options.outage.get()
  'outage:close': Answer<'outage:close'> = async ({ id }) => {
    this.options.outage.close(id)
    return null
  }
}
