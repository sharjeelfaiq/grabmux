import { HistoryStore } from '@shared/backend/database/history'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { Dimensions, View } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { openDatabase } from '@/backend/open-database'
import { MENU_GROUPS, type MenuGroupName } from '@shared/ui/common/menu-groups'
import { MenuButton, MenuGroup, MoreMenu } from '@/ui/above/more-menu'
import { WIDTHS } from '@/ui/above/at-button'
import { COLOURS } from '@/ui/colours'
import { Select } from '@/ui/select'
import { Text } from '@/ui/text'
import engine from '../../native/engine'

const DATABASE = 'menus.db'
const history = new HistoryStore(openDatabase(DATABASE, engine.folders().files))
history.add(
  { id: 'kites_00001', title: 'Kites', durationSeconds: 60 },
  { kind: 'best' },
  'content://kites',
)
globalThis.grabmux = startBackend({
  version: '1.0.0',
  isRelease: true,
  databaseName: DATABASE,
}).client
// The stores ask the backend as soon as they are loaded.
const { SavedMenu } = jest.requireActual<typeof import('@/features/saved/saved-menu')>(
  '@/features/saved/saved-menu',
)
const { NextRow } = jest.requireActual<typeof import('@/features/queue/next-row')>(
  '@/features/queue/next-row',
)

const open = (title: string) =>
  fireEvent.press(screen.getByRole('button', { name: `More: ${title}` }))
const groups = () => screen.getAllByLabelText(new RegExp(`^(${MENU_GROUPS.join('|')})$`))
const namesIn = (group: string) =>
  within(screen.getByLabelText(group))
    .getAllByRole('button')
    .map((one) => one.props['accessibilityLabel'] as string)

afterEach(() => jest.restoreAllMocks())

/** The groups that are there, in the order of every menu. */
function expectOrder() {
  const names = groups().map((one) => one.props['accessibilityLabel'] as MenuGroupName)
  expect(names).toEqual(MENU_GROUPS.filter((name) => names.includes(name)))
  return names
}

it('has the entries of a saved video in groups, and deleting last in the colour of a problem', async () => {
  const [item] = history.list()
  await render(<SavedMenu item={{ ...item!, bytes: 5, files: undefined }} canSelect />)
  await open('Kites')
  expect(expectOrder()).toEqual([...MENU_GROUPS])
  expect(namesIn('Open and share')).toEqual(
    expect.arrayContaining(['Select: Kites', 'Send: Kites', 'Listen only: Kites']),
  )
  expect(namesIn('Change')).toEqual(
    expect.arrayContaining(['Change name: Kites', 'Collections: Kites', 'Read the text: Kites']),
  )
  expect(namesIn('Remove')).toEqual(['Remove from list: Kites'])
  expect(namesIn('Delete')).toEqual(['Delete file: Kites'])
  expect(screen.getByText('Delete file')).toHaveStyle({ color: COLOURS.destructive[0] })
  expect(screen.getByText('Remove from list')).toHaveStyle({ color: COLOURS.foreground[0] })
})

it('leaves out what cannot be done with a missing file', async () => {
  const [item] = history.list()
  await render(<SavedMenu item={{ ...item!, bytes: null, files: undefined }} canSelect={false} />)
  await open('Kites')
  expect(expectOrder()).toEqual(['Open and share', 'Change', 'Remove'])
  expect(namesIn('Open and share')).toEqual(['Copy link: Kites'])
})

it('has the same order in the queue, and stays open for several steps', async () => {
  const item = {
    id: 1,
    videoId: 'boats_00001',
    title: 'Boats',
    quality: { kind: 'best' },
    state: 'waiting',
    subtitles: null,
    missingSubtitles: [],
    notes: [],
  }
  await render(<NextRow row={{ item, isNext: false } as never} />)
  await open('Boats')
  expect(expectOrder()).toEqual(['Change', 'Remove'])
  expect(namesIn('Change').at(-1)).toBe('Change quality: Boats')
})

const menu = (onPress = () => undefined as void) => (
  <MoreMenu title="Kites" facts={<Text>5 MB</Text>}>
    <MenuGroup name="Change">
      <MenuButton onPress={onPress}>Collections</MenuButton>
    </MenuGroup>
    <MenuGroup name="Delete">{false}</MenuGroup>
  </MoreMenu>
)

describe('beside its button', () => {
  let place: number[]
  const window = async (width: number, height = 900) => {
    const size = { width, height, scale: 1, fontScale: 1 }
    jest.spyOn(Dimensions, 'get').mockReturnValue(size)
    await act(() => Dimensions.set({ window: size, screen: size }))
  }
  beforeEach(() => {
    // The type of a view does not name what the app calls.
    const prototype = View.prototype as unknown as {
      measureInWindow: (tell: (...place: number[]) => void) => void
    }
    jest.spyOn(prototype, 'measureInWindow').mockImplementation((tell) => tell(...place))
  })

  it('opens where there is room, and across the screen where there is none', async () => {
    place = [700, 60, 48, 48]
    for (const width of [390, 800]) {
      await window(width)
      const press = jest.fn()
      const { unmount } = await render(menu(press))
      await open('Kites')
      expect(screen.getByText('5 MB')).toBeOnTheScreen()
      // An empty group is not there.
      expect(expectOrder()).toEqual(['Change'])
      const isPanel = width === 390
      expect(screen.queryAllByRole('button', { name: 'Close' })).toHaveLength(isPanel ? 1 : 0)
      if (!isPanel) {
        expect(screen.getByTestId('menu')).toHaveStyle({ ...WIDTHS, top: 112, right: 52 })
      }
      await fireEvent.press(screen.getByRole('button', { name: 'Collections' }))
      expect(press).toHaveBeenCalledTimes(1)
      expect(screen.queryByText('5 MB')).toBeNull()
      await unmount()
    }
  })

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  const select = (labels: string[], onChange = jest.fn()) => (
    <Select
      label="Day"
      options={labels.map((label) => ({ value: label, label }))}
      value="Friday"
      onChange={onChange}
    />
  )
  const field = () => screen.getByRole('combobox', { name: 'Day: Friday' })

  it('has up to seven values with a tick at the chosen one, and more in a panel', async () => {
    place = [20, 300, 350, 48]
    await window(390)
    for (const labels of [days, [...days, 'No day']]) {
      const change = jest.fn()
      const { unmount } = await render(select(labels, change))
      await fireEvent.press(field())
      expect(field().props['accessibilityState']).toEqual({ expanded: true })
      const isPanel = labels.length > 7
      expect(screen.queryAllByTestId('menu')).toHaveLength(isPanel ? 0 : 1)
      expect(screen.queryAllByRole('button', { name: 'Close' })).toHaveLength(isPanel ? 1 : 0)
      const rows = screen.getAllByRole('radio')
      const chosen = rows.filter((row) => row.props['accessibilityState'].checked === true)
      expect(rows).toHaveLength(labels.length)
      expect(chosen).toHaveLength(1)
      expect(within(chosen[0]!).getByText('Friday')).toBeOnTheScreen()
      await fireEvent.press(screen.getByRole('radio', { name: 'Sunday' }))
      expect(change.mock.calls).toEqual([['Sunday']])
      expect(screen.queryByRole('radio')).toBeNull()
      await unmount()
    }
  })

  it('is as wide as its field, and stays inside the window', async () => {
    place = [20, 300, 160, 48]
    await window(200)
    await render(select(days))
    await fireEvent.press(field())
    const about = { minWidth: 160, maxWidth: 172, left: 20, top: 352 }
    expect(screen.getByTestId('menu')).toHaveStyle(about)
  })

  it('changes nothing when it is closed without a choice', async () => {
    place = [20, 300, 350, 48]
    await window(390)
    for (const labels of [days, [...days, 'No day']]) {
      const change = jest.fn()
      const { unmount } = await render(select(labels, change))
      await fireEvent.press(field())
      // The back button of the phone.
      await fireEvent(screen.getAllByRole('radio')[0]!, 'requestClose')
      expect(screen.queryByRole('radio')).toBeNull()
      expect(change).not.toHaveBeenCalled()
      await unmount()
    }
  })
})
