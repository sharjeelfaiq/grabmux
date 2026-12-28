import { useEffect } from 'react'
import { useAppStore } from '@shared/ui/app/app-store'
import {
  IPV4,
  PROXY,
  proxyModes,
  TEST,
  useProxyForm,
  useProxyMode,
} from '@shared/ui/internet/proxy-form'
import type { TextInputProps } from 'react-native'
import { Button } from '../../ui/button'
import { Stack, Wrap } from '../../ui/layout'
import { Select } from '../../ui/select'
import { Alert, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { SwitchRow } from '../../ui/rows/line'
import { Row } from '../../ui/rows/row'

/** Android would correct these words, or offer to keep them. */
const EXACTLY: TextInputProps = {
  autoCapitalize: 'none',
  autoComplete: 'off',
  autoCorrect: false,
  importantForAutofill: 'no',
}

export function ProxyRow() {
  const form = useProxyForm()
  const { type, load } = form
  const mode = useProxyMode()
  useEffect(() => void load(), [load])
  return (
    <Row name={PROXY.name} note={PROXY.note}>
      <Select label={PROXY.name} options={proxyModes()} value={mode} onChange={form.choose} />
      {mode === 'own' && (
        <Stack gap={12}>
          <TextField
            {...EXACTLY}
            label={PROXY.address}
            inputMode="url"
            placeholder={PROXY.example}
            value={form.address}
            onChangeText={(address) => type({ address })}
          />
          <TextField
            {...EXACTLY}
            label={PROXY.user}
            value={form.user}
            onChangeText={(user) => type({ user })}
          />
          <TextField
            {...EXACTLY}
            label={PROXY.password}
            secureTextEntry
            placeholder={form.saved?.hasPassword ? PROXY.kept : undefined}
            value={form.password}
            onChangeText={(password) => type({ password })}
          />
          {form.problem && <Alert>{form.problem}</Alert>}
          <Wrap>
            <Button onPress={() => void form.save()}>{PROXY.save}</Button>
            {form.saved && (
              <Button variant="link" onPress={() => void form.delete()}>
                {PROXY.delete}
              </Button>
            )}
          </Wrap>
          <Text size="small" tone="muted">
            {PROXY.secret}
          </Text>
        </Stack>
      )}
    </Row>
  )
}

export function OnlyIPv4Row() {
  const { settings, setConnection } = useAppStore()
  return (
    <SwitchRow
      name={IPV4.name}
      note={IPV4.note}
      isOn={settings?.onlyIPv4 === true}
      onChange={(onlyIPv4) => void setConnection({ onlyIPv4 })}
    />
  )
}

export function ConnectionTestRow() {
  const { isTesting, result, test } = useProxyForm()
  return (
    <Row name={TEST.name} note={TEST.note}>
      <Wrap>
        <Button disabled={isTesting} onPress={() => void test()}>
          {isTesting ? TEST.busy : TEST.button}
        </Button>
      </Wrap>
      {result && (result.isOk ? <Text>{result.text}</Text> : <Alert>{result.text}</Alert>)}
    </Row>
  )
}
