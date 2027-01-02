import { expect, it } from 'vitest'
import { pairUp, type FoundFile, type WantedFile } from '@shared/backend/settings/pair-files'

const file = (place: string, bytes?: number): WantedFile => ({ place, bytes })
const lies = (place: string, bytes: number | null): FoundFile => ({ place, bytes })
/** Only the numbers. Each wanted file has one place unless it is a list. */
const numbers = (wanted: (WantedFile | WantedFile[])[], found: FoundFile[]) =>
  pairUp(
    wanted.map((one) => [one].flat()),
    found,
  ).map((pair) => pair.found)

it('takes the file at the same place first, then one with its name', () => {
  const found = [lies('Kites.mp4', 5), lies('Boats/Kites.mp4', 5)]
  expect(numbers([file('Boats/Kites.mp4', 5)], found)).toEqual([[1, 0]])
  expect(numbers([file('Sea/Kites.mp4', 5)], found)).toEqual([[0, 1]])
  // The PC keeps folders, and a phone hands over everything flat.
  expect(numbers([file('Boats/Kites.mp4', 5)], [lies('Kites.mp4', 5)])).toEqual([[0]])
})

it('knows a file again that got a number, in either form of an accent and in capital letters', () => {
  const found = [lies('Kites (1).mp4', 5), lies('CAFE\u0301.MP4', 7), lies('Boats (2) (1).mp4', 9)]
  const wanted = [file('Kites.mp4', 5), file('Caf\u00e9.mp4', 7), file('Boats (2).mp4', 9)]
  expect(numbers(wanted, found)).toEqual([[0], [1], [2]])
  // The one without a number is another video.
  expect(numbers([file('Kites (2).mp4', 5)], [lies('Kites.mp4', 5)])).toEqual([[]])
})

it('never takes a file of another size, and says that it was changed', () => {
  expect(pairUp([[file('Kites.mp4', 5)]], [lies('Kites.mp4', 6)])).toEqual([
    { found: [], isChanged: true },
  ])
  expect(pairUp([[file('Kites.mp4', 5)]], [lies('Boats.mp4', 5)])).toEqual([
    { found: [], isChanged: false },
  ])
  // Here the other size belongs to the other video.
  const wanted = [[file('A/Kites.mp4', 5)], [file('B/Kites.mp4', 6)]]
  expect(pairUp(wanted, [lies('Kites.mp4', 6)])).toEqual([
    { found: [], isChanged: false },
    { found: [0], isChanged: false },
  ])
})

it('gives two files with one name to the right videos by their sizes', () => {
  const found = [lies('Kites.mp4', 6), lies('Kites.mp4', 5)]
  expect(numbers([file('A/Kites.mp4', 5), file('B/Kites.mp4', 6)], found)).toEqual([[1], [0]])
})

it('offers a file of unknown size, and the others with its name in case it is the wrong one', () => {
  const found = [lies('Kites.mp4', null), lies('Kites.mp4', null)]
  const wanted = [file('A/Kites.mp4', 5), file('B/Kites.mp4', 6)]
  expect(numbers(wanted, found)).toEqual([
    [0, 1],
    [1, 0],
  ])
  // A size that fits says more.
  expect(numbers([wanted[0]!], [...found, lies('Kites.mp4', 5)])[0]?.[0]).toBe(2)
})

it('does not guess when the list has no size', () => {
  const found = [lies('A/Kites.mp4', 5), lies('B/Kites.mp4', 6), lies('Boats.mp4', 7)]
  expect(numbers([file('B/Kites.mp4')], found)).toEqual([[1]])
  expect(numbers([file('Kites.mp4')], found)).toEqual([[]])
  expect(numbers([file('Sea/Boats.mp4')], found)).toEqual([[2]])
  expect(numbers([file('Sea/Boats (1).mp4')], found)).toEqual([[]])
  // Files that a phone picked have no folders, so two can be at the same place.
  expect(numbers([file('Kites.mp4')], [lies('Kites.mp4', 5), lies('Kites.mp4', 6)])).toEqual([[]])
})

it('uses a file once, except for entries that name exactly the same one', () => {
  const found = [lies('Kites.mp4', 5)]
  expect(numbers([file('A/Kites.mp4', 5), file('B/Kites.mp4', 5)], found)).toEqual([[0], []])
  expect(numbers([file('A/Kites.mp4', 5), file('A/Kites.mp4', 5)], found)).toEqual([[0], [0]])
  // Whoever has the exact place gets it, also if the other one comes first.
  expect(numbers([file('A/Kites.mp4', 5), file('Kites.mp4', 5)], found)).toEqual([[], [0]])
  const two = [lies('Kites.mp4', 5), lies('Kites (1).mp4', 5)]
  expect(numbers([file('A/Kites.mp4', 5), file('B/Kites.mp4', 5)], two)).toEqual([[0], [1]])
})

it('finds a renamed video under the name of an older list', () => {
  const both = [file('Dragons.mp4', 5), file('Kites.mp4', 5)]
  expect(numbers([both], [lies('Kites.mp4', 5)])).toEqual([[0]])
  expect(numbers([both], [lies('Kites.mp4', 5), lies('Dragons.mp4', 5)])).toEqual([[1, 0]])
})

it('is quick with thousands of files that look the same', () => {
  const alike = Array.from({ length: 10_000 }, (_, index) => index)
  const wanted = alike.map((index) => file(`${index}/Kites.mp4`, 5))
  for (const bytes of [5, null]) {
    const start = performance.now()
    const pairs = numbers(
      wanted,
      alike.map(() => lies('Kites.mp4', bytes)),
    )
    expect(performance.now() - start).toBeLessThan(2000)
    // Nobody gets a file that is meant for somebody else.
    const firsts = pairs.flatMap(([first]) => first ?? [])
    expect(new Set(firsts).size).toBe(firsts.length)
  }
})

it('pairs a thousand videos without mixing them up, and quickly', () => {
  const places = Array.from({ length: 1000 }, (_, index) => [`C${index % 7}/${index}.mp4`, index])
  const wanted = places.map(([place, index]) => file(place as string, 1000 + (index as number)))
  const found = wanted.map(({ place, bytes }) => lies(place.split('/')[1]!, bytes!)).reverse()
  const start = performance.now()
  const pairs = numbers(wanted, found)
  expect(performance.now() - start).toBeLessThan(2000)
  expect(pairs).toEqual(wanted.map((_, index) => [999 - index]))
})
