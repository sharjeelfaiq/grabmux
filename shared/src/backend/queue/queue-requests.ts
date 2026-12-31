import type { Handlers } from '@shared/backend/answer-request'
import type { Downloads } from '@shared/backend/downloads/downloads'
import { ListRequests } from '@shared/backend/lists/list-requests'
import type { Readings } from '@shared/backend/video/readings'
import { videoForPage } from '@shared/backend/video/video-for-page'
import { titled } from '@shared/backend/files/file-details'
import { nameIn } from '@shared/backend/files/list-folder'
import type { AfterRepair } from './after-repair'
import type { VideoQueue } from './video-queue'

type Answer<N extends keyof Handlers> = Handlers[N]

/** Answers the requests about the queue and about what is planned beside it. */
export abstract class QueueRequests extends ListRequests {
  abstract readonly queue: VideoQueue
  protected abstract readonly downloads: Downloads
  abstract readonly readings: Readings
  protected abstract readonly again: AfterRepair

  'video:file-name': Answer<'video:file-name'> = async ({ videoId, name }) => {
    const known = this.readings.find(videoId) ?? this.queue.details.ofVideo(videoId)
    if (!known) return null
    const { details } = known
    const naming = this.options.settings.get()
    return nameIn(naming.saveFolder, {
      video: titled(details, name.trim() || details.title),
      naming,
    })
  }

  'queue:get': Answer<'queue:get'> = async () => {
    const state = this.queue.state()
    const alone = this.downloads.runningAlone
    if (!alone || state.recording) return state
    // A page that comes back after an error does not know about it any more.
    const { jobId, job } = alone
    const video = videoForPage(job.details, false)
    return { ...state, recording: { jobId, video, quality: job.quality } }
  }
  'failed:count-again': Answer<'failed:count-again'> = () => this.again.count()
  'failed:try-again': Answer<'failed:try-again'> = async ({ isWanted }) => {
    await this.again.answer(isWanted)
    return null
  }
  'queue:add': Answer<'queue:add'> = async (input) => this.queue.additions.add(input)
  'queue:add-links': Answer<'queue:add-links'> = async (input) =>
    this.queue.additions.addLinks(input)
  'queue:add-list': Answer<'queue:add-list'> = async (input) => this.queue.additions.addList(input)
  'queue:add-post': Answer<'queue:add-post'> = async (input) => this.queue.additions.addPost(input)
  'queue:save-link': Answer<'queue:save-link'> = async (input) =>
    this.queue.additions.saveLink(input)
  'queue:start': Answer<'queue:start'> = async () => this.queue.start()
  'queue:schedule': Answer<'queue:schedule'> = async (input) => this.queue.plan(input)
  'queue:cut-off': Answer<'queue:cut-off'> = async ({ goesOn }) => {
    await this.queue.cutOff.end(goesOn)
    return this.queue.state()
  }
  'queue:remind': Answer<'queue:remind'> = async (input) => this.queue.remind(input)
  'planned:add': Answer<'planned:add'> = async (input) => this.queue.planned.wait(input)
  'planned:remove': Answer<'planned:remove'> = async ({ videoId }) =>
    this.queue.planned.remove(videoId)
  'queue:allow-data': Answer<'queue:allow-data'> = async (input) => this.queue.allowData(input)
  'queue:move': Answer<'queue:move'> = async (input) => this.queue.move(input)
  'queue:group': Answer<'queue:group'> = (input) => this.queue.changeGroup(input)
  'queue:video': Answer<'queue:video'> = async ({ id }) => this.queue.video(id)
  'queue:change': Answer<'queue:change'> = async (input) => this.queue.change(input)
  'queue:restore': Answer<'queue:restore'> = async () => this.queue.restore()
  'queue:remove': Answer<'queue:remove'> = async (input) => this.queue.remove(input)
  'queue:retry': Answer<'queue:retry'> = async (input) => this.queue.retry(input)
  'queue:cancel': Answer<'queue:cancel'> = (input) => this.queue.cancel(input)
}
