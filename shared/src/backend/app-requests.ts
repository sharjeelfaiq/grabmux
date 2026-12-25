import { describeApp, openLicence } from './about'
import type { Handlers } from './answer-request'
import { forgetBotCheck } from './bot-checks'
import { openPage } from './open-page'
import type { BackendOptions } from './options'
import { addSession, deleteSession, sessionState } from './session/session-requests'

type Answer<N extends keyof Handlers> = Handlers[N]

/** Answers the requests about Grabmux itself, which have nothing to do with a video. */
export class AppRequests {
  constructor(protected readonly options: BackendOptions) {}

  'engines:get': Answer<'engines:get'> = () => this.options.updates.status()
  'engines:check': Answer<'engines:check'> = () => this.options.updates.check()
  'engines:install': Answer<'engines:install'> = () => this.options.updates.install()
  'engines:use-previous': Answer<'engines:use-previous'> = ({ name }) =>
    this.options.updates.usePrevious(name)
  'engines:use-channel': Answer<'engines:use-channel'> = ({ channel }) =>
    this.options.updates.useChannel(channel)

  'session:get': Answer<'session:get'> = () => sessionState(this.options)
  'session:add': Answer<'session:add'> = async ({ site }) => {
    const reply = await addSession(this.options, site)
    if (reply.isAdded) forgetBotCheck(this.options, site)
    return reply
  }
  'session:delete': Answer<'session:delete'> = ({ site }) => deleteSession(this.options, site)
  'session:open-extension': Answer<'session:open-extension'> = ({ browser }) =>
    openPage(this.options, browser)

  'bot-check:forget': Answer<'bot-check:forget'> = async ({ site }) => {
    forgetBotCheck(this.options, site)
    return null
  }

  'about:get': Answer<'about:get'> = () => describeApp(this.options)
  'licence:open': Answer<'licence:open'> = ({ name }) => openLicence(this.options, name)
  'feedback:open': Answer<'feedback:open'> = () => openPage(this.options, 'feedback')
  'website:open': Answer<'website:open'> = ({ page }) => openPage(this.options, page)
  'report:open': Answer<'report:open'> = () => openPage(this.options, 'report')
  'outage:get': Answer<'outage:get'> = () => this.options.outage.get()
  'outage:close': Answer<'outage:close'> = async ({ id }) => {
    this.options.outage.close(id)
    return null
  }
}
