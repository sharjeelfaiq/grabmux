// Counts how many days people could not save from a site, or looks for new breakages.
//   npm run breakages                             the tables of docs/breakages.md
//   npm run breakages -- --new                    what yt-dlp's project has since the last look
//   npm run breakages -- --new --since 2026-12-01
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { SITE_IDS, SITES } from '@shared/facts/sites/sites'
import { isOpen, lostDays, readList, startOf, type BreakageList } from './breakage-list'
import { news } from './breakage-news'

/** The numbers, the same for everybody. They come from the list alone and never from a clock. */
export function table(list: BreakageList): string {
  const rows = [
    ['Year', 'Site', 'Full', 'Stable', 'Preview', 'Partial', 'Stable', 'Preview'],
    ['---', '---', '--:', '--:', '--:', '--:', '--:', '--:'],
  ]
  const years = [list.from, list.to].map((day) => Number(day.slice(0, 4))) as [number, number]
  for (let year = years[0]; year <= years[1]; year++) {
    const sums = [0, 0, 0, 0, 0, 0]
    const add = (name: string, numbers: readonly number[]) =>
      rows.push([
        String(year),
        name,
        ...numbers.map((number, column) => (column % 3 ? number.toFixed(1) : String(number))),
      ])
    for (const site of SITE_IDS) {
      const begun = (partial: boolean) =>
        list.breakages.filter(
          (one) =>
            one.site === site &&
            one.partial === partial &&
            new Date(startOf(one)).getUTCFullYear() === year,
        ).length
      const stable = lostDays(list, site, year, 'stable')
      const preview = lostDays(list, site, year, 'preview')
      const numbers = [
        begun(false),
        stable.full,
        preview.full,
        begun(true),
        stable.partial,
        preview.partial,
      ]
      if (numbers.every((number) => number === 0)) continue
      add(SITES[site], numbers)
      numbers.forEach((number, column) => (sums[column]! += number))
    }
    add('All', sums)
  }
  const widths = rows[0]!.map((_, column) => Math.max(...rows.map((row) => row[column]!.length)))
  const cells = (row: readonly string[]) =>
    row.map((cell, column) => cell[column < 2 ? 'padEnd' : 'padStart'](widths[column]!))
  return rows.map((row) => `| ${cells(row).join(' | ')} |`).join('\n')
}

export async function main(root: string, args: string[]): Promise<void> {
  try {
    const { values } = parseArgs({
      args,
      options: { new: { type: 'boolean' }, since: { type: 'string' } },
    })
    const list = readList(readFileSync(join(root, '../docs/breakages.json'), 'utf8'))
    if (values.new) {
      console.log(await news(list, values.since ?? list.to))
      return
    }
    const open = list.breakages.filter(isOpen).length
    console.log(table(list))
    console.log(
      `\n${list.breakages.length} breakages from ${list.from} to ${list.to}. ` +
        `${open} are still open and count until the last day.`,
    )
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
