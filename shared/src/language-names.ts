// YouTube names the languages of its subtitles, and most other sites give only their codes. The
// JavaScript engine of the Android app has no such names, so these are here.
const NAMES = `
ar Arabic,bg Bulgarian,bn Bengali,ca Catalan,cs Czech,da Danish,de German,el Greek,en English,
es Spanish,et Estonian,fa Persian,fi Finnish,fil Filipino,fr French,he Hebrew,hi Hindi,hr Croatian,
hu Hungarian,id Indonesian,it Italian,ja Japanese,ko Korean,lt Lithuanian,lv Latvian,ms Malay,
nb Norwegian,nl Dutch,no Norwegian,pl Polish,pt Portuguese,ro Romanian,ru Russian,sk Slovak,
sl Slovenian,sr Serbian,sv Swedish,ta Tamil,te Telugu,th Thai,tr Turkish,uk Ukrainian,ur Urdu,
vi Vietnamese,zh Chinese`

const BY_CODE = new Map(
  NAMES.trim()
    .split(/,\s*/)
    .map((pair) => {
      const [code = '', name = ''] = pair.split(' ')
      return [code, name] as const
    }),
)

/** Those that can be chosen in Settings, by name. */
export const LANGUAGES = [...BY_CODE]
  .filter(([code]) => code !== 'nb')
  .map(([value, label]) => ({ value, label }))
  .sort((a, b) => a.label.localeCompare(b.label, 'en'))

/** "pt-BR" is "Portuguese (BR)". A code without a name stays as it is. */
export function languageName(id: string): string {
  const [code = '', region] = id.replace(/-(auto|x-autogen)$/, '').split(/[-_]/)
  const name = BY_CODE.get(code.toLowerCase())
  if (!name) return id
  return region ? `${name} (${region})` : name
}
