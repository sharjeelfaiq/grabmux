import { Button } from '../../ui/button'
import { RowBox } from '../../ui/rows/group'
import { Text } from '../../ui/text'

/** Something is on in Grabmux and off in Android, so nothing would happen. */
export const Refused = ({ what, onOpen }: { what: string; onOpen: () => void }) => (
  <RowBox>
    <Text>Android does not allow Grabmux {what}.</Text>
    <Button variant="plain" style={{ alignSelf: 'flex-start', marginLeft: -8 }} onPress={onOpen}>
      Open Android's settings
    </Button>
  </RowBox>
)
