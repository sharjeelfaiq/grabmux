import { FOR_A_FRIEND } from '@shared/facts/app/for-a-friend'
import { FUNCTIONS } from '@shared/facts/app/functions'
import { useState } from 'react'
import { Share } from 'react-native'
import { RowBox } from '../../ui/rows/group'
import { LineButton } from '../../ui/rows/line-button'
import { Alert } from '../../ui/text'

/** Opens Android's Share menu, where the user picks the app and the person. Grabmux sends nothing itself. */
export function ForAFriend() {
  const [problem, setProblem] = useState<string | null>(null)
  const share = () =>
    Share.share({ message: FOR_A_FRIEND }).then(
      () => setProblem(null),
      () => setProblem('Android could not open its Share menu.'),
    )
  return (
    <>
      <LineButton name={FUNCTIONS.friend.name} onPress={() => void share()} />
      {problem && (
        <RowBox>
          <Alert>{problem}</Alert>
        </RowBox>
      )}
    </>
  )
}
