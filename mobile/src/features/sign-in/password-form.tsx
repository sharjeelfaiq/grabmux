import { useState } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'

/** Asks for the password of a video. It leaves this form only for the next reading. */
export function PasswordForm({ onSend }: { onSend: (password: string) => void }) {
  const [password, setPassword] = useState('')
  const send = () => password && onSend(password)
  return (
    <View style={{ width: '100%', gap: 8 }}>
      <Text size="small" tone="muted">
        Password of the video
      </Text>
      <TextField
        accessibilityLabel="Password of the video"
        secureTextEntry
        // It belongs to this video, not to an account.
        autoComplete="off"
        importantForAutofill="no"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={200}
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={send}
      />
      <Button variant="default" disabled={!password} onPress={send}>
        Read the video
      </Button>
    </View>
  )
}
