import type { ExtensionBrowser } from '@shared/api'
import type { SignInSite } from '@shared/facts/sites/sites'
import {
  addSignIn,
  deleteSignInFile,
  LAST_STEP,
  LEFT_FILE,
  signInTexts,
} from '@shared/ui/sign-in/sign-in'
import { useState } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Dialog } from '../../ui/above/dialog'
import { Alert, Text } from '../../ui/text'

interface SignInDialogProps {
  site: SignInSite
  onClose: () => void
  onAdded: () => void
}

const steps = ({ signIn, plainPage }: ReturnType<typeof signInTexts>) => [
  'On a computer, add a cookie export extension to the browser. Grabmux did not make these. The guide of yt-dlp, its download engine, names them.',
  "In the browser's extension settings, allow it in private or incognito windows.",
  signIn,
  ...(plainPage
    ? [`In the same tab, go to ${plainPage}. This plain page helps the sign-in last longer.`]
    : []),
  'Click the extension and export the cookies as a cookies.txt file. Then close the private window. Do not sign out.',
  'Bring the file to this phone, for example with a USB cable. Then delete it on the computer.',
  LAST_STEP,
]

export function SignInDialog({ site, onClose, onAdded }: SignInDialogProps) {
  const texts = signInTexts(site)
  const [problem, setProblem] = useState<string | null>(null)
  /** The name of the file, after its sign-in was added. */
  const [left, setLeft] = useState<string | null>(null)
  const choose = async () => {
    const reply = await addSignIn(site)
    if (reply?.file) setLeft(reply.file)
    else if (reply?.isAdded) onAdded()
    else setProblem(reply ? reply.problem : 'The sign-in could not be saved.')
  }
  const open = async (browser: ExtensionBrowser) =>
    setProblem(await grabmux.openExtension({ browser }).catch(() => null))
  if (left) return <LeftFile name={left} onDone={onAdded} />
  return (
    <Dialog title={texts.title} onClose={onClose}>
      <Text isBold>{texts.warning}</Text>
      {/* Declining is the safe choice, so it comes first. */}
      <Button variant="default" onPress={onClose}>
        Stay signed out
      </Button>
      <Text>{texts.limits} a browser on a computer as a file.</Text>
      {steps(texts).map((step, index) => (
        <View key={step} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Text>{index + 1}.</Text>
            <Text style={{ flex: 1 }}>{step}</Text>
          </View>
          {index === 0 && (
            <>
              <Button onPress={() => void open('chrome')}>Open page for Chrome or Edge</Button>
              <Button onPress={() => void open('firefox')}>Open page for Firefox</Button>
            </>
          )}
        </View>
      ))}
      <Text tone="muted">
        {texts.keeps} phone {texts.sends}
      </Text>
      {problem && <Alert>{problem}</Alert>}
      <Button onPress={() => void choose()}>Choose the file</Button>
    </Dialog>
  )
}

/** Nothing is deleted without a press. Closing it keeps the file. */
function LeftFile({ name, onDone }: { name: string; onDone: () => void }) {
  const [problem, setProblem] = useState<string | null>(null)
  const remove = async () => {
    const problem = await deleteSignInFile()
    if (problem) setProblem(problem)
    else onDone()
  }
  return (
    <Dialog title={LEFT_FILE.title} onClose={onDone}>
      <Text>{LEFT_FILE.text(name, 'phone')}</Text>
      {problem ? (
        <>
          <Alert>{problem}</Alert>
          <Button onPress={onDone}>Close</Button>
        </>
      ) : (
        <>
          <Button variant="default" onPress={() => void remove()}>
            {LEFT_FILE.delete}
          </Button>
          <Button onPress={onDone}>{LEFT_FILE.keep}</Button>
        </>
      )}
    </Dialog>
  )
}
