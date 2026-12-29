import { createElement, type ComponentType } from 'react'
import { StyleSheet, type TextInputProps, type TextProps, type TextStyle } from 'react-native'
// @ts-expect-error It has no types.
import { Text as WebText, TextInput as WebInput } from 'react-native-web'

// Text as a phone shows it: in the size that is set in Android, and with its own way to align it. The scene names the
// size, for example x200 for 200%.
const names = location.hash.slice(1).split('+')
export const FONT_SCALE = Number(/\bx(\d+)\b/.exec(names.join(' '))?.[1] ?? 100) / 100

type Shown = Pick<TextProps, 'maxFontSizeMultiplier' | 'style'>
const larger = ({ maxFontSizeMultiplier, style }: Shown): TextStyle => {
  const flat = StyleSheet.flatten(style) ?? {}
  const by = Math.min(FONT_SCALE, maxFontSizeMultiplier ?? FONT_SCALE)
  const { fontSize, lineHeight, letterSpacing } = flat
  return {
    ...flat,
    ...(fontSize && { fontSize: fontSize * by }),
    ...(lineHeight && { lineHeight: lineHeight * by }),
    ...(letterSpacing && { letterSpacing: letterSpacing * by }),
    // A browser puts Arabic letters to the right by itself, and React Native on Android to the left.
    textAlign: flat.textAlign ?? 'left',
  }
}
export const Text = ({ maxFontSizeMultiplier, style, ...props }: TextProps) =>
  createElement(WebText as ComponentType<TextProps>, {
    ...props,
    style: larger({ maxFontSizeMultiplier, style }),
  })
export const TextInput = ({ maxFontSizeMultiplier, style, ...props }: TextInputProps) =>
  createElement(WebInput as ComponentType<TextInputProps>, {
    ...props,
    style: larger({ maxFontSizeMultiplier, style }),
  })
