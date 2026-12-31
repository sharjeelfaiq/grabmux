import { describe, expect, it, vi } from 'vitest'
import { answerRequest } from '@shared/backend/answer-request'
import type { Backend } from '@shared/backend/backend'
import { downloadEventSchema, requests, type RequestName } from '../../../shared/src/api'

const fakeBackend = () => {
  const handler = vi.fn(() => Promise.resolve('answer'))
  const names = Object.keys(requests) as RequestName[]
  const backend = Object.fromEntries(names.map((name) => [name, handler])) as unknown as Backend
  return { backend, handler }
}

describe('answerRequest', () => {
  it.each<[RequestName, unknown]>([
    ['link:take', undefined],
    ['video:details', { text: '' }],
    ['download:start', { videoId: 'x', quality: { kind: 'resolution', resolution: 1080 } }],
    ['download:cancel', { jobId: 'x', keepPartialFiles: true }],
    ['settings:get', undefined],
    ['folder:choose', undefined],
    ['engines:get', undefined],
    ['engines:check', undefined],
    ['engines:install', undefined],
    ['engines:use-previous', { name: 'deno' }],
    ['engines:use-channel', { channel: 'preview' }],
    ['download:open', { jobId: 'x', action: 'show' }],
    ['clipboard:read', undefined],
    ['clipboard:take-link', undefined],
    ['about:get', undefined],
    ['app-update:install', undefined],
    ['licence:open', { name: 'ffmpeg' }],
    ['session:get', undefined],
    ['session:add', { site: 'tiktok' }],
    ['session:delete', { site: 'youtube' }],
    ['session:delete-file', undefined],
    ['feedback:open', undefined],
    ['report:open', undefined],
    ['outage:get', undefined],
    ['outage:close', { id: '2026-12-25-youtube' }],
    ['website:open', { page: 'help' }],
    ['website:open', { page: 'aiApps' }],
    ['apps:copy-address', undefined],
    ['download:merge-again', { jobId: 'x' }],
    ['download:delete-files', { jobId: 'x' }],
    ['log:show', { log: 'x.log', action: 'copy' }],
    ['failed:get', undefined],
    ['failed:retry', { id: 1 }],
    ['settings:set', { defaultQuality: { kind: 'audio' } }],
  ])('passes a valid %s message on', async (name, message) => {
    const { backend, handler } = fakeBackend()
    expect(await answerRequest(backend, name, message)).toBe('answer')
    expect(handler).toHaveBeenCalledExactlyOnceWith(message)
  })

  it.each<[RequestName, unknown]>([
    ['video:details', undefined],
    ['video:details', { text: 5 }],
    ['video:details', { text: 'x'.repeat(4001) }],
    ['video:details', { text: 'x', extra: '--exec' }],
    ['download:start', { videoId: 'x' }],
    ['download:start', { videoId: 'x', quality: { kind: '-f worst' } }],
    ['download:start', { videoId: 'x', quality: { kind: 'resolution', resolution: '1080' } }],
    ['download:cancel', { jobId: '', keepPartialFiles: true }],
    ['download:cancel', { jobId: 'x' }],
    ['download:open', { jobId: 'x', action: 'open', file: 'C:\\Windows\\notepad.exe' }],
    ['engines:install', { url: 'https://evil.example/x.exe' }],
    ['engines:use-previous', { name: '..\\evil' }],
    ['engines:use-channel', { channel: 'master' }],
    ['log:show', { log: 'x.log', action: 'delete' }],
    ['failed:retry', { id: 1, log: '../x' }],
    ['failed:remove', {}],
    ['history:remove', { ids: [] }],
    ['history:delete-files', { ids: [1], file: 'C:\\Windows\\notepad.exe' }],
    ['history:open-several', { ids: [1], action: 'open' }],
    ['download:delete-files', { jobId: 'x', folder: 'C:\\Windows' }],
    ['session:add', { site: 'youtube', file: 'C:\\cookies.txt' }],
    ['session:delete-file', { file: 'C:\\cookies.txt' }],
    ['session:add', { site: '..' }],
    ['feedback:open', { address: 'https://example.org' }],
    ['report:open', { address: 'https://example.org' }],
    ['outage:get', { address: 'https://example.org' }],
    ['outage:close', {}],
    ['website:open', { page: 'https://example.org' }],
    ['apps:copy-address', { address: 'https://example.org' }],
    ['settings:get', { all: true }],
    ['licence:open', { name: '../../secret' }],
    ['settings:set', { noticeRead: true, saveFolder: 'C:\\' }],
    // The page may not pick a folder by itself.
    ['folder:choose', { saveFolder: 'C:\\Windows' }],
    ['settings:set', { defaultQuality: { kind: 'best' }, saveFolder: 'C:\\Windows' }],
  ])('refuses a wrong %s message: %j', async (name, message) => {
    const { backend, handler } = fakeBackend()
    await expect(answerRequest(backend, name, message)).rejects.toThrow('refused')
    expect(handler).not.toHaveBeenCalled()
  })
})

it('describes download events', () => {
  const finished = { type: 'finished', jobId: 'x', file: 'C:\\a.mkv', bytes: 5 }
  expect(downloadEventSchema.parse(finished)).toEqual(finished)
  expect(downloadEventSchema.safeParse({ type: 'finished', jobId: 'x' }).success).toBe(false)
})
