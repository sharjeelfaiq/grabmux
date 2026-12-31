import { useEffect, type ReactNode } from 'react'
import type { Settings } from '@shared/api'
import { FUNCTIONS } from '@shared/facts/app/functions'
import { SOUND_CHOICES, soundName, useSoundChoice } from '@shared/ui/settings/sound-choice'
import { playSound } from '@/features/listen/play-sound'
import { Button } from '@/ui/button'
import { Radio } from '@/ui/choice'
import { Buttons, Note, SettingLine } from '@/ui/rows/line'
import { RowBox } from '@/ui/rows/block'

/** Which sound is heard, with those of Windows below ours. */
export function SoundChoice({ settings }: { settings: Settings }) {
  const list = useSoundChoice(settings, playSound)
  return (
    <SettingLine
      name={FUNCTIONS.soundChoice.name}
      value={soundName(settings)}
      rows={<SoundRows list={list} />}
    >
      <div>
        <Buttons>
          {SOUND_CHOICES.map(({ sound, label }) => (
            <Button key={sound} onClick={() => void list.hear(sound)}>
              {label}
            </Button>
          ))}
        </Buttons>
        <div role="status" className="space-y-1.5 not-empty:pt-4">
          {list.words.map((words) => (
            <Note key={words}>{words}</Note>
          ))}
        </div>
      </div>
    </SettingLine>
  )
}

function SoundRows({ list }: { list: ReturnType<typeof useSoundChoice> }) {
  const { look } = list
  useEffect(() => void look(), [look])
  const rowOf = ({ value, name, isDefault }: (typeof list.own)[number]) => (
    <Radio
      key={value}
      name="notification-sound"
      isChosen={value === list.chosen}
      onChoose={() => void list.choose(value)}
      label={isDefault ? `${name}, default` : name}
      className="rounded-xs bg-row hover:bg-row-hover"
    >
      <span className="min-w-0 flex-1 font-semibold wrap-anywhere">{name}</span>
      {isDefault && <span className="text-sm text-muted-foreground">Default</span>}
    </Radio>
  )
  return (
    <div role="radiogroup" aria-label={FUNCTIONS.soundChoice.name} className="contents">
      <Heading>Grabmux</Heading>
      {list.own.map(rowOf)}
      {list.device.length > 0 && <Heading>Windows</Heading>}
      {list.device.map(rowOf)}
    </div>
  )
}

const Heading = ({ children }: { children: ReactNode }) => (
  <RowBox className="pt-4 pb-1.5">
    <h3 className="text-sm font-semibold text-muted-foreground">{children}</h3>
  </RowBox>
)
