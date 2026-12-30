import type { RunningProgram } from '@shared/backend/common/running'

const stopped: string[] = []
/** Programs that never end by themselves. */
jest.mock('@/platform/run-program', () => ({
  runProgram: ({ file }: { file: string }): RunningProgram => {
    let end: () => void
    const finished = new Promise<{ code: null; reason: 'stopped' }>((done) => {
      end = () => done({ code: null, reason: 'stopped' })
    })
    return { finished, stop: async () => (stopped.push(file), end()) }
  },
}))
import { runAll, startProgram, test as deviceTest } from '../../device/harness'

it('stops what a test has left behind at its limit, before the next one begins', async () => {
  const seen: string[] = []
  const log = jest.spyOn(console, 'log').mockImplementation((line: string) => void seen.push(line))
  let isFree = false
  deviceTest('waits forever', async () => {
    const server = startProgram({ file: '/bin/server', args: ['8799'] })
    try {
      await startProgram({ file: '/bin/ffmpeg', args: ['-i', 'hls.m3u8'] }).finished
    } finally {
      await server.stop()
      isFree = true
    }
  })
  deviceTest('comes next', async () => {
    if (!isFree) throw new Error('The server still runs')
  })
  await runAll(50)
  log.mockRestore()

  const [first, second, end] = seen.map((line) => JSON.parse(line.replace('DEVICE-TEST ', '')))
  expect(first).toMatchObject({ name: 'waits forever', passed: false })
  expect(first.text).toContain('Still running: server 8799 | ffmpeg -i hls.m3u8')
  expect(second).toMatchObject({ name: 'comes next', passed: true })
  expect(end).toMatchObject({ total: 2, failed: 1 })
  expect(stopped).toEqual(expect.arrayContaining(['/bin/server', '/bin/ffmpeg']))
})
