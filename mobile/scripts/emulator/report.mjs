// Shows the results of the tests that ran in the app. Fails if one failed or the end is missing.
import { readFileSync } from 'node:fs'

const lines = readFileSync(process.argv[2], 'utf8').split(/\r?\n/)
for (const line of lines) if (line.startsWith('DEVICE-INFO')) console.log(line)
const results = lines
  .filter((line) => line.startsWith('DEVICE-TEST '))
  .map((line) => JSON.parse(line.slice('DEVICE-TEST '.length)))
for (const { name, passed, ms, text } of results.filter(({ name }) => name)) {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${name} (${ms} ms)${passed ? '' : `\n${text}`}`)
}
const end = results.find((result) => result.end)
console.log(end ? `${end.total - end.failed} of ${end.total} passed` : 'The tests did not end')
process.exitCode = end && end.total > 0 && end.failed === 0 ? 0 : 1
