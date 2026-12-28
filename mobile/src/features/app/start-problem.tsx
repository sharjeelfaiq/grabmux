import { APP_NAME } from '@shared/app-info'
import { ScrollView } from 'react-native'
import { useColours } from '../../ui/colours'
import { Stack } from '../../ui/layout'
import { Heading, Text } from '../../ui/text'

interface Props {
  reason: string
  /** The reason is already written for the user. */
  isExplained?: boolean
}

/** Without its settings and lists nothing else works, so this replaces the whole app. */
export function StartProblem({ reason, isExplained = false }: Props) {
  const colours = useColours()
  return (
    <ScrollView
      style={{ backgroundColor: colours.background }}
      contentContainerStyle={{ padding: 24, paddingTop: 72 }}
    >
      <Stack>
        <Heading>{APP_NAME} could not start</Heading>
        {isExplained ? (
          <Text selectable>{reason}</Text>
        ) : (
          <Text>
            Its settings could not be opened. Close {APP_NAME} and open it again. If this stays,
            check that the phone has free space.
          </Text>
        )}
        <Text>Your saved videos are not affected.</Text>
        {!isExplained && (
          <Text size="small" tone="muted" selectable>
            {reason}
          </Text>
        )}
      </Stack>
    </ScrollView>
  )
}
