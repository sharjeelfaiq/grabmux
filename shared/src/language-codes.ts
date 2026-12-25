// From two letters to the three that video files use (ISO 639-1 and 639-2/T).
// "iw" and "in" are old codes that YouTube still uses.
const CODES = `
aa:aar af:afr ak:aka am:amh ar:ara as:asm az:aze ba:bak be:bel bg:bul bm:bam bn:ben bo:bod br:bre
bs:bos ca:cat ce:che co:cos cs:ces cu:chu cv:chv cy:cym da:dan de:deu dv:div dz:dzo ee:ewe el:ell
en:eng eo:epo es:spa et:est eu:eus fa:fas ff:ful fi:fin fo:fao fr:fra fy:fry ga:gle gd:gla gl:glg
gn:grn gu:guj gv:glv ha:hau he:heb hi:hin hr:hrv hu:hun hy:hye ia:ina id:ind ig:ibo ii:iii in:ind
is:isl it:ita iu:iku iw:heb ja:jpn jv:jav ka:kat ki:kik kk:kaz kl:kal km:khm kn:kan ko:kor kr:kau
ks:kas kw:cor ky:kir la:lat lb:ltz lg:lug ln:lin lo:lao lt:lit lu:lub lv:lav mg:mlg mi:mri mk:mkd
ml:mal mn:mon mr:mar ms:msa mt:mlt my:mya nb:nob nd:nde ne:nep nl:nld nn:nno no:nor nr:nbl oc:oci
om:orm or:ori os:oss pa:pan pl:pol ps:pus pt:por qu:que rm:roh rn:run ro:ron ru:rus rw:kin sa:san
sc:srd sd:snd se:sme sg:sag si:sin sk:slk sl:slv sn:sna so:som sq:sqi sr:srp ss:ssw st:sot su:sun
sv:swe sw:swa ta:tam te:tel tg:tgk th:tha ti:tir tk:tuk tn:tsn to:ton tr:tur ts:tso tt:tat ug:uig
uk:ukr ur:urd uz:uzb ve:ven vi:vie vo:vol wo:wol xh:xho yi:yid yo:yor zh:zho zu:zul`

const BY_TWO_LETTERS = new Map(
  CODES.trim()
    .split(/\s+/)
    .map((pair) => pair.split(':') as [string, string]),
)

/** The code for a subtitle track. "und" means that the language is not known. */
export function threeLetterCode(id: string): string {
  const [language = ''] = id.toLowerCase().split(/[-_]/)
  return BY_TWO_LETTERS.get(language) ?? (/^[a-z]{3}$/.test(language) ? language : 'und')
}

/** Whether a track of any site is in this language, whatever its region. */
export function isInLanguage(id: string, language: string): boolean {
  // Norwegian has a code of its own for how most people write it.
  const codeOf = (one: string) => threeLetterCode(one).replace('nob', 'nor')
  return codeOf(language) !== 'und' && codeOf(id) === codeOf(language)
}
