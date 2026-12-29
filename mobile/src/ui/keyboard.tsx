import { useEffect, useRef, useState, type ReactNode } from 'react'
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

/**
 * Back closes an open keyboard. On a slow phone the app hears of the same press too, once the keyboard has begun
 * to go. What lies below the keyboard stays then, and the next press counts for it.
 */
export function useBackBelowKeyboard(onBack: () => void): () => void {
  const isOpen = useRef(false)
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => void (isOpen.current = true))
    const hidden = Keyboard.addListener('keyboardDidHide', () => void (isOpen.current = false))
    return () => {
      shown.remove()
      hidden.remove()
    }
  }, [])
  return () => {
    if (!isOpen.current) return onBack()
    isOpen.current = false
    Keyboard.dismiss()
  }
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
