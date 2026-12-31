import { LINK_QUESTION } from '@shared/facts/text/description'
import { Alert } from 'react-native'

/** The question of Android before a link of a stranger is opened. */
export const askToOpen = (address: string): Promise<boolean> =>
  new Promise((answer) =>
    Alert.alert(
      LINK_QUESTION.title,
      `${address}\n\n${LINK_QUESTION.note}`,
      [
        { text: LINK_QUESTION.no, style: 'cancel', onPress: () => answer(false) },
        { text: LINK_QUESTION.yes, onPress: () => answer(true) },
      ],
      { cancelable: true, onDismiss: () => answer(false) },
    ),
  )
