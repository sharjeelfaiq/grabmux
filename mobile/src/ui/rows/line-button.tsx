import { RowButton, RowWords } from './group'
import { Icon } from '../icon'

interface LineButtonProps {
  name: string
  /** What is chosen now, or how many there are. */
  value?: string
  label?: string
  onPress: () => void
}

/** A line that opens something: its name, and below it what is chosen. */
export const LineButton = ({ name, value, label, onPress }: LineButtonProps) => (
  <RowButton
    accessibilityRole="button"
    accessibilityLabel={label ?? (value ? `${name}: ${value}` : name)}
    onPress={onPress}
  >
    <RowWords name={name} note={value} />
    <Icon name="next" size={18} colour="muted-foreground" />
  </RowButton>
)
