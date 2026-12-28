import { useAppStore } from '@shared/ui/app/app-store'
import { SOUND_CHOICES, SOUNDS_NOTE } from '@shared/ui/settings/settings-choices'
import engine from '../../../modules/grabmux-engine'
import { playSound } from '../listen/play-sound'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { SwitchLine } from '../../ui/rows/line'

export function SoundSettings({ isOn }: { isOn: boolean }) {
  const setSounds = useAppStore((state) => state.setSounds)
  return (
    <SwitchLine
      name="Sounds"
      note={SOUNDS_NOTE}
      isOn={isOn}
      onChange={(isOn) => void setSounds(isOn)}
    >
      <Wrap>
        {SOUND_CHOICES.map(({ sound, label }) => (
          <Button key={sound} onPress={() => playSound(sound)}>
            {label}
          </Button>
        ))}
        <Button variant="plain" onPress={() => void engine.openNoticeSettings()}>
          Choose others in Android
        </Button>
      </Wrap>
    </SwitchLine>
  )
}
