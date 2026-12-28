import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { GoodCopies } from '@shared/backend/database/good-copies'
import { HistoryStore } from '@shared/backend/database/history'
import { DamagedDatabase, openSafely, replaceDamaged } from '@shared/backend/database/open-safely'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { DamagedStart } from '@/features/problems/damaged-start'
import { databaseFiles } from '@/backend/open-database'
import { phone } from '../../native/engine'

const file = join(phone.root, 'damaged.db').replaceAll('\\', '/')

function damage() {
  try {
    openSafely(databaseFiles, file)
  } catch (error) {
    if (error instanceof DamagedDatabase) return error
    throw error
  }
  throw new Error('It opened')
}

beforeEach(() => {
  for (const name of ['.db', '-good-1.db', '-good-2.db']) {
    databaseFiles.remove(file.replace('.db', name))
  }
  const database = openSafely(databaseFiles, file)
  new HistoryStore(database).add(
    { id: 'aaaaaaaaaaa', title: 'A video from last week', durationSeconds: 60 },
    { kind: 'best', container: 'mkv' },
    'content://a',
  )
  new GoodCopies(database, databaseFiles, file).look()
  databaseFiles.close(database)
  writeFileSync(file, 'No database at all. '.repeat(500))
})

it('goes back to the last good copy with one press', async () => {
  const { copy } = damage()
  const begin = jest.fn(() => () => <Text>The app</Text>)
  await render(<DamagedStart copy={copy} begin={begin} />)
  expect(screen.getByText(/Your saved videos are not affected/)).toBeOnTheScreen()
  expect(screen.getByText(/with 1 video in the history/)).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: /^Use the copy from/ }))
  expect(begin).toHaveBeenCalledWith(copy)
  expect(screen.getByText('The app')).toBeOnTheScreen()

  replaceDamaged(databaseFiles, file, copy)
  const database = openSafely(databaseFiles, file)
  expect(database.prepare('SELECT title FROM downloads').pluck().all()).toEqual([
    'A video from last week',
  ])
  databaseFiles.close(database)
  expect(readFileSync(file.replace('.db', '-damaged.db'), 'utf8')).toContain('No database')
})

it('offers only empty lists when there is no good copy', async () => {
  databaseFiles.remove(file.replace('.db', '-good-1.db'))
  const { copy } = damage()
  await render(<DamagedStart copy={copy} begin={() => () => null} />)
  expect(screen.queryByRole('button', { name: /^Use the copy/ })).toBeNull()
  expect(screen.getByRole('button', { name: 'Start with empty lists' })).toBeOnTheScreen()
  replaceDamaged(databaseFiles, file)
  databaseFiles.close(openSafely(databaseFiles, file))
  expect(existsSync(file)).toBe(true)
})
