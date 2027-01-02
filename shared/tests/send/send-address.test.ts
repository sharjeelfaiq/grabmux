import { expect, test } from 'vitest'
import { addressFor, isCode, targetIn } from '@shared/facts/send/send-address'

const PAGE = 'https://grabmux.app/connect#'
const pin = 'a1'.repeat(32)
const network = { name: 'DIRECT-g7-Kites123', password: 'k'.repeat(16) }
const pc = { hosts: ['192.168.1.20', '10.0.0.5'], port: 47_653, pin }

test('writes the code of a PC as every published version reads it', () => {
  const address = `${PAGE}192.168.1.20,10.0.0.5/47653/${pin}`
  expect(addressFor(pc)).toBe(address)
  expect(targetIn(address)).toEqual(pc)
  expect(targetIn(address.replace(PAGE, 'grabmux://connect/'))).toEqual(pc)
})

test.each([
  ['beside the home network', { ...pc, network }],
  ['without any home network', { ...pc, hosts: [], network }],
])('reads what it wrote about the network of a phone, %s', (_where, target) => {
  const address = addressFor(target)
  expect(address).toMatch(/\/DIRECT-g7-Kites123\/k{16}$/)
  expect(targetIn(address)).toEqual(target)
})

const { name, password } = network
test.each([
  ['no address and no network', `/47653/${pin}`],
  ['a public address', `8.8.8.8/47653/${pin}`],
  ['a public address beside a network', `8.8.8.8/47653/${pin}/${name}/${password}`],
  ['five addresses', `${Array(5).fill('10.0.0.5').join(',')}/47653/${pin}`],
  ['an ordinary Wi-Fi', `/47653/${pin}/FRITZ!Box 7590/${password}`],
  ['a Wi-Fi with a similar name', `/47653/${pin}/DIRECT-Kites123/${password}`],
  ['a harmful name', `/47653/${pin}/DIRECT-g7-"><b>123/${password}`],
  ['a harmful password', `/47653/${pin}/${name}/Abcdefgh1234567%0A`],
  ['a network without a password', `/47653/${pin}/${name}`],
  ['a port that only the system uses', `10.0.0.5/0080/${pin}`],
  ['a port that is none', `10.0.0.5/99999/${pin}`],
  ['a newer form', `10.0.0.5/47653/${pin}/${name}/${password}/more`],
  ['nothing', ''],
])('reads no code with %s, but knows that it is one', (_what, text) => {
  for (const beginning of [PAGE, 'grabmux://connect/']) {
    expect(targetIn(beginning + text)).toBeUndefined()
    expect(isCode(beginning + text)).toBe(true)
  }
})

test.each([
  'https://grabmux.app/connect',
  `https://grabmux.app.example.com/connect#10.0.0.5/47653/${pin}`,
  `https://example.com/?${PAGE}10.0.0.5/47653/${pin}`,
  'grabmux://video/aaaaaaaaaaa',
])('takes %s for no code', (address) => {
  expect(isCode(address)).toBe(false)
  expect(targetIn(address)).toBeUndefined()
})
