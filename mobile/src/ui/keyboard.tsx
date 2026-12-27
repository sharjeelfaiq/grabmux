import { useEffect, useState, type ReactNode } from 'react'
import { Keyboard, KeyboardAvoidingView } from 'react-native'
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context'

export function useIsTyping(): boolean {
  const [isTyping, setIsTyping] = useState(false)
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setIsTyping(true))
    const hidden = Keyboard.addListener('keyboardDidHide', () => setIsTyping(false))
    return () => {
      shown.remove()
      hidden.remove()
    }
  }, [])
  return isTyping
}

/** For a window that Android does not make smaller while the keyboard is there. */
export function AboveKeyboard({ children }: { children: ReactNode }) {
  const isTyping = useIsTyping()
  const insets = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      {/* The keyboard covers the buttons of Android. */}
      <SafeAreaInsetsContext value={isTyping ? { ...insets, bottom: 0 } : insets}>
        {children}
      </SafeAreaInsetsContext>
    </KeyboardAvoidingView>
  )
}
