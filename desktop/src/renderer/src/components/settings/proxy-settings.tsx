import { useEffect, type ReactNode } from 'react'
import { Row } from '@/components/rows'
import { PickOne } from '@/components/settings/pick-one'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { TextField } from '@/components/ui/text-field'
import { useAppStore } from '@shared/ui/app-store'
import { IPV4, PROXY, proxyModes, TEST, useProxyForm, useProxyMode } from '@shared/ui/proxy-form'

const Labelled = ({ name, children }: { name: string; children: ReactNode }) => (
  <label className="grid gap-1 text-sm">
    {name}
    {children}
  </label>
)

function ProxyRow() {
  const form = useProxyForm()
  const { type, problem, load } = form
  const mode = useProxyMode()
  useEffect(() => void load(), [load])
  return (
    <Row
      name={PROXY.name}
      note={PROXY.note}
      control={
        <PickOne label={PROXY.name} choices={proxyModes()} chosen={mode} onChange={form.choose} />
      }
    >
      {mode === 'own' && (
        <form
          className="grid max-w-md gap-3 py-2"
          onSubmit={(event) => {
            event.preventDefault()
            void form.save()
          }}
        >
          <Labelled name={PROXY.address}>
            <TextField
              aria-invalid={problem !== null}
              placeholder={PROXY.example}
              value={form.address}
              spellCheck={false}
              onChange={({ target }) => type({ address: target.value })}
            />
          </Labelled>
          <Labelled name={PROXY.user}>
            <TextField
              value={form.user}
              spellCheck={false}
              autoComplete="off"
              onChange={({ target }) => type({ user: target.value })}
            />
          </Labelled>
          <Labelled name={PROXY.password}>
            <TextField
              type="password"
              placeholder={form.saved?.hasPassword ? PROXY.kept : undefined}
              value={form.password}
              autoComplete="off"
              onChange={({ target }) => type({ password: target.value })}
            />
          </Labelled>
          {problem && <p role="alert">{problem}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit">{PROXY.save}</Button>
            {form.saved && (
              <Button type="button" onClick={() => void form.delete()}>
                {PROXY.delete}
              </Button>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{PROXY.secret}</p>
        </form>
      )}
    </Row>
  )
}

function ConnectionTest() {
  const { isTesting, result, test } = useProxyForm()
  return (
    <Row
      name={TEST.name}
      note={TEST.note}
      control={
        <Button disabled={isTesting} onClick={() => void test()}>
          {isTesting ? TEST.busy : TEST.button}
        </Button>
      }
    >
      {result && <p role={result.isOk ? 'status' : 'alert'}>{result.text}</p>}
    </Row>
  )
}

/** Which way Grabmux goes to the internet. */
export function ProxySettings() {
  const { settings, setConnection } = useAppStore()
  if (!settings) return null
  return (
    <>
      <ProxyRow />
      <Row
        name={IPV4.name}
        note={IPV4.note}
        control={
          <Switch
            label={IPV4.name}
            isOn={settings.onlyIPv4}
            onChange={(onlyIPv4) => void setConnection({ onlyIPv4 })}
          />
        }
      />
      <ConnectionTest />
    </>
  )
}
