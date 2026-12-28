import { APP_NAME } from '@shared/app-info'
import { AlonePage, Notice } from '../../ui/layout'
import { Text } from '../../ui/text'

interface Props {
  reason: string
  /** The reason is already written for the user. */
  isExplained?: boolean
}

/** Without its settings and lists nothing else works, so this replaces the whole app. */
export function StartProblem({ reason, isExplained = false }: Props) {
  return (
    <AlonePage title={`${APP_NAME} could not start`}>
      <Notice>
        {isExplained ? (
          <Text selectable>{reason}</Text>
        ) : (
          <Text>
            Its settings could not be opened. Close {APP_NAME} and open it again. If this stays,
            check that the phone has free space.
          </Text>
        )}
        <Text>Your saved videos are not affected.</Text>
      </Notice>
      {!isExplained && (
        <Text size="small" tone="muted" selectable>
          {reason}
        </Text>
      )}
    </AlonePage>
  )
}
