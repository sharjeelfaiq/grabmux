import type { ExtensionBrowser } from '@shared/api'
import { useState } from 'react'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Dialog } from '../ui/dialog'
import { Alert, Text } from '../ui/text'

interface SignInDialogProps {
  onClose: () => void
  onAdded: () => void
}

const STEPS = [
  'On a computer, add a cookie export extension to the browser. Grabmux did not make these. The guide of yt-dlp, its download engine, names them.',
  "In the browser's extension settings, allow it in private or incognito windows.",
  'Open one private window and sign in to youtube.com with the spare account.',
  'In the same tab, go to youtube.com/robots.txt. This plain page helps the sign-in last longer.',
  'Click the extension and export the cookies as a cookies.txt file. Then close the private window. Do not sign out.',
  'Bring the file to this phone, for example with a USB cable, and choose it here. Afterwards, delete it on the phone and on the computer.',
]

export function SignInDialog({ onClose, onAdded }: SignInDialogProps) {
  const [problem, setProblem] = useState<string | null>(null)
  const choose = async () => {
    const reply = await grabmux.addSession().catch(() => null)
    if (reply?.isAdded) onAdded()
    else setProblem(reply ? reply.problem : 'The sign-in could not be saved.')
  }
  const open = async (browser: ExtensionBrowser) =>
    setProblem(await grabmux.openExtension({ browser }).catch(() => null))
  return (
    <Dialog title="Use a YouTube sign-in?" onClose={onClose}>
      <Text isBold>
        YouTube may ban an account that is used this way. Use a spare account, never your main one.
      </Text>
      {/* Declining is the safe choice, so it comes first. */}
      <Button variant="default" onPress={onClose}>
        Stay signed out
      </Button>
      <Text>
        Signing in does not always get past this check. Google does not allow signing in inside apps
        like Grabmux, so you bring the sign-in from a browser on a computer as a file.
      </Text>
      {STEPS.map((step, index) => (
        <View key={step} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Text>{index + 1}.</Text>
            <Text style={{ flex: 1 }}>{step}</Text>
          </View>
          {index === 0 && (
            <>
              <Button onPress={() => void open('chrome')}>Show page for Chrome or Edge</Button>
              <Button onPress={() => void open('firefox')}>Show page for Firefox</Button>
            </>
          )}
        </View>
      ))}
      <Text tone="muted">
        Grabmux uses only the cookies of youtube.com. It keeps an encrypted copy on this phone and
        sends it only to YouTube. You can delete it in Settings.
      </Text>
      {problem && <Alert>{problem}</Alert>}
      <Button onPress={() => void choose()}>Choose the file</Button>
    </Dialog>
  )
}
