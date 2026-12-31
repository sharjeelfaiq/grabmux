import type { Settings } from '@shared/api'
import { FUNCTIONS } from '@shared/facts/app/functions'
import { useAppStore } from '@shared/ui/app/app-store'
import {
  SOUND_CHOICES,
  soundName,
  SOUNDS_NOTE,
  useSoundChoice,
} from '@shared/ui/settings/sound-choice'
import { useEffect } from 'react'
import { AppState, View } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { playSound } from '../listen/play-sound'
import { Button } from '../../ui/button'
import { Choice, ChoiceWords } from '../../ui/choice'
import { Wrap } from '../../ui/layout'
import { Group } from '../../ui/rows/group'
import { Note, SettingLine, SwitchLine } from '../../ui/rows/line'

export function SoundSettings({ settings }: { settings: Settings }) {
  const setSounds = useAppStore((state) => state.setSounds)
  return (
    <>
      <SwitchLine
        name="Sounds"
        note={SOUNDS_NOTE}
        isOn={settings.sounds}
        onChange={(isOn) => void setSounds(isOn)}
      />
      <SettingLine name={FUNCTIONS.soundChoice.name} value={soundName(settings)}>
        <SoundList settings={settings} />
      </SettingLine>
    </>
  )
}

/** Our own sounds, and below them those of the phone. */
function SoundList({ settings }: { settings: Settings }) {
  const { own, device, chosen, words, look, hear, choose } = useSoundChoice(settings, playSound)
  useEffect(() => {
    void look()
    // Back from Android's own settings.
    const change = AppState.addEventListener('change', () => void look())
    return () => change.remove()
  }, [look])
  const rowOf = ({ value, name, isDefault }: (typeof own)[number]) => (
    <Choice
      key={value}
      isChosen={value === chosen}
      onChoose={() => void choose(value)}
      label={isDefault ? `${name}, default` : name}
    >
      <ChoiceWords name={name} facts="" end={isDefault ? 'Default' : null} />
    </Choice>
  )
  return (
    <>
      <Wrap>
        {SOUND_CHOICES.map(({ sound, label }) => (
          <Button key={sound} onPress={() => void hear(sound)}>
            {label}
          </Button>
        ))}
        <Button variant="plain" onPress={() => void engine.openNoticeSettings()}>
          Choose others in Android
        </Button>
      </Wrap>
      {words.length > 0 && (
        <View accessibilityLiveRegion="polite" style={{ gap: 6 }}>
          {words.map((text) => (
            <Note key={text}>{text}</Note>
          ))}
        </View>
      )}
      <View
        collapsable={false}
        accessibilityRole="radiogroup"
        accessibilityLabel={FUNCTIONS.soundChoice.name}
      >
        <Group title="Grabmux">{own.map(rowOf)}</Group>
        {device.length > 0 && <Group title="This phone">{device.map(rowOf)}</Group>}
      </View>
    </>
  )
}
