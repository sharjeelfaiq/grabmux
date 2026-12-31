import engine from '../../modules/grabmux-engine'
import { DOWNLOADS, filesBeside, savedFile, takesLargeFiles } from '../../src/platform/saving'
import { check, same, test } from './harness'
import { saveClip } from './save-clip'

// The questions and answers around it are tested in desktop/tests/unit/saved/saved-file.test.ts and names.test.ts.
test('knows the sizes of many files at once, and deletes a saved one for good', async () => {
  const { event, client } = await saveClip({ kind: 'best', container: 'mp4' })
  const { address } = savedFile(event.file)
  const missing = address.replace(/\d+$/, '999999')
  // So many that Android is asked for all files in one question.
  const many = Array.from({ length: 5000 }, (_, index) => (index % 2 ? missing : address))
  const began = Date.now()
  const sizes = await engine.savedSizes(many)
  const ms = Date.now() - began
  same(sizes.length, many.length, 'The number of answers')
  same(sizes.slice(0, 2), [event.bytes, null], 'The sizes')
  same(await engine.savedSizes([address, missing]), [event.bytes, null], 'The sizes of a few')
  console.log(`DEVICE-INFO the sizes of 5000 files took ${ms} ms`)
  check(ms < 5000, `It took ${ms} ms`)

  const [saved] = await client.getHistory()
  same(await client.deleteSavedFiles({ ids: [saved!.id] }), [], 'The problem')
  same(await engine.savedBytes(address), null, 'The size of the deleted file')
  same(await client.getHistory(), [], 'The history')
  same(await engine.deleteSaved(address, Date.now()), 'missing', 'Deleting it again')
})

test('gives a saved video and its subtitles another name', async () => {
  const wanted = { languages: ['en'], embed: false }
  const quality = { kind: 'best', container: 'mp4', name: 'Our trip: day 1' } as const
  const { event, client, saved } = await saveClip(quality, undefined, {}, wanted)
  const nameOf = (file: string) => savedFile(file).name
  same(saved.title, 'Our trip: day 1', 'The title in the list')
  same(saved.siteTitle, 'Local: clip', 'The title of the site')
  const stem = /^(Our trip day 1 \[localvid_01\](?: \(\d+\))?)\.mp4$/.exec(nameOf(event.file))?.[1]
  check(stem !== undefined, nameOf(event.file))

  // Somebody else's file has the name already, so this one gets a number and its subtitles too.
  const source = `${engine.folders().cache}/kites-${Date.now()}.mp4`
  await engine.writeText(source, 'kites', false)
  const wish = 'Kites \u067e\u062a\u0646\u06af [localvid_01].mp4'
  const taken = await engine.saveVideo(source, null, null, wish, 'video/mp4')
  const rename = (name: string) => client.renameSaved({ id: saved.id, name })
  same(await rename('Kites? \u067e\u062a\u0646\u06af'), null, 'The problem')
  const [item] = await client.getHistory()
  const now = nameOf(item!.file)
  check(/^Kites \u067e\u062a\u0646\u06af \[localvid_01\].*\.mp4$/.test(now), now)
  check(now !== taken.name, 'Two files have one name')
  same(item!.bytes, event.bytes, 'The size of the file')
  const beside = await filesBeside(item!.file)
  same(
    beside.map(({ name }) => name),
    [now.replace(/mp4$/, 'en.srt')],
    'The subtitles beside it',
  )
  // The same name again changes nothing.
  same(
    await rename('Kites \u067e\u062a\u0646\u06af'),
    null,
    'The problem with nearly the same name',
  )
  same(nameOf((await client.getHistory())[0]!.file).startsWith('Kites'), true, 'The name')
  same(await client.deleteSavedFiles({ ids: [saved.id] }), [], 'The deletion after that')
  await engine.takeBack(taken.uri)
  for (const { file } of beside) await engine.takeBack(savedFile(file).address)
})

// Android finds a free name only among the first 32. The folders that a user chooses are in scripts/emulator/name-tests.mjs.
test('saves and renames a file also when 32 with its name are there', async () => {
  const source = `${engine.folders().cache}/same.txt`
  const save = async (name: string, type: string) => {
    await engine.writeText(source, name, false)
    return engine.saveVideo(source, null, null, name, type)
  }
  const files = {
    mp4: 'video/mp4',
    m4a: 'audio/mp4',
    jpg: 'image/jpeg',
    srt: 'application/x-subrip',
  }
  for (const [ending, type] of Object.entries(files)) {
    const stem = `Same name ${Date.now()}`
    const saved = []
    try {
      for (let i = 0; i < 34; i++) saved.push(await save(`${stem}.${ending}`, type))
      const names = saved.map(({ name }) => name)
      same(new Set(names).size, 34, `Different names in ${names.join(', ')}`)
      same(names.slice(32), [`${stem} (32).${ending}`, `${stem} (33).${ending}`], 'The last names')
      const last = saved.at(-1)!
      same(
        await engine.savedBytes(last.uri),
        `${stem}.${ending}`.length,
        'The size of the last one',
      )

      const other = await save(`Other ${stem}.${ending}`, type)
      saved.push(other)
      const renamed = await engine.renameSaved(other.uri, Date.now(), `${stem}.${ending}`)
      same(
        renamed,
        { state: 'renamed', uri: other.uri, name: `${stem} (34).${ending}` },
        'The other one after that',
      )
    } finally {
      for (const { uri } of saved) await engine.takeBack(uri)
    }
  }
})

test('knows a memory card that takes no file over 4 GB', async () => {
  const drives = (await engine.readText('/proc/self/mounts')).split('\n')
  const cards = drives.flatMap(
    (line) => / \S+\/([\dA-F]{4}-[\dA-F]{4}) (\S+) /.exec(line)?.slice(1) ?? [],
  )
  console.log(`DEVICE-INFO The memory card is ${cards.join(' ')}`)
  const folder = (id: string) =>
    `content://com.android.externalstorage.documents/tree/${encodeURIComponent(`${id}:Videos`)}`
  // GitHub gives this phone a card, see android-checks.yml. Android formats it with FAT32.
  const card = cards[0]
  check(card !== undefined, drives.filter((line) => /storage|media_rw/.test(line)).join('\n'))
  same(await takesLargeFiles(folder(card!)), false, 'The card')
  same(await takesLargeFiles(folder('primary')), true, "The phone's own storage")
  same(await takesLargeFiles(DOWNLOADS), true, 'Downloads')
})
