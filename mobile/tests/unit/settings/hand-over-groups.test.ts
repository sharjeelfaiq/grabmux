import { filesFrom, nextGroup, stepsFor, type VideoFiles } from '@/backend/hand-over-groups'

const video = (id: string, count: number): VideoFiles => ({
  id,
  files: Array.from({ length: count }, (_, at) => ({ at, file: `${id}.${at}` })),
})

/** All groups, one after the other, as if the user always said yes. */
function groupsOf(videos: VideoFiles[], most: number) {
  const groups: ReturnType<typeof nextGroup>[] = []
  let place = { ids: videos.map(({ id }) => id), skip: 0 }
  while (place.ids.length > 0) {
    const group = nextGroup(filesFrom(videos, place), groups.length === 0 ? most - 1 : most)
    groups.push(group)
    place = group.next
  }
  return groups
}

it('hands over every file once, and counts a video with its last file', () => {
  const videos = [video('1', 1), video('2', 6), video('3', 1), video('4', 2)]
  const groups = groupsOf(videos, 4)
  expect(groups.map(({ files }) => files)).toEqual([
    ['1.0', '2.0', '2.1'],
    ['2.2', '2.3', '2.4', '2.5'],
    ['3.0', '4.0', '4.1'],
  ])
  expect(groups.map(({ whole }) => whole)).toEqual([['1'], ['2'], ['3', '4']])
  expect(groups).toHaveLength(stepsFor(10, 4))
})

it('needs one step for 199 files, and two for 200, because of the list', () => {
  expect([1, 199, 200, 399, 400].map((files) => stepsFor(files, 200))).toEqual([1, 1, 2, 2, 3])
  for (const count of [199, 200, 399, 400]) {
    expect(groupsOf([video('1', count)], 200)).toHaveLength(stepsFor(count, 200))
  }
})

it('goes on at the right file when others were deleted meanwhile', () => {
  const [one, two] = [video('1', 4), video('2', 1)]
  const { next } = nextGroup([one, two], 2)
  expect(next).toEqual({ ids: ['1', '2'], skip: 2 })
  // The first file of the video and the whole second video are gone.
  const left = filesFrom([{ ...one, files: one.files.slice(1) }], next)
  const last = nextGroup(left, 9)
  expect(last).toEqual({ files: ['1.2', '1.3'], whole: ['1'], next: { ids: [], skip: 0 } })
})
