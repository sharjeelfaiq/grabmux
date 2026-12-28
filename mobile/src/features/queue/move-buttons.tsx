import { canMove, isThere, MOVES, moveRow, type Row } from '@shared/ui/queue/order'
import { AccessibilityInfo } from 'react-native'
import { MenuButton } from '../../ui/above/more-menu'

/** Moves a waiting video or a whole list without dragging. The menu stays open, for several steps. */
export function MoveButtons({ row, title }: { row: Row; title: string }) {
  if (!canMove(row)) return null
  return MOVES.map(({ to, name }) => (
    <MenuButton
      key={to}
      staysOpen
      accessibilityLabel={`${name}: ${title}`}
      disabled={isThere(row, to)}
      onPress={() =>
        void moveRow(row, to).then((place) => AccessibilityInfo.announceForAccessibility(place))
      }
    >
      {name}
    </MenuButton>
  ))
}
