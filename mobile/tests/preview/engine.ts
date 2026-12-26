export default {
  canStartOnTime: () => Promise.resolve(!location.search.includes('refused')),
  addListener: () => ({ remove: () => undefined }),
  folders: () => ({ files: '/files', work: '/work', cache: '/cache', programs: '/programs' }),
  describeFolder: () => Promise.resolve({ name: 'Holiday videos' }),
  setButtonsForDark: () => Promise.resolve(),
  shareVideo: () => Promise.resolve(),
  // The player of saved sound.
  open: () => Promise.resolve(),
  setSpeed: () => Promise.resolve(),
  setPicture: () => Promise.resolve(),
  statusApps: () => Promise.resolve(['com.whatsapp', 'com.whatsapp.w4b']),
  statusPicture: async (uri: string) => {
    const photos = new URLSearchParams(location.search).get('photos')
    if (!photos) return null
    const picture = await (await fetch(`${photos}/${uri}.jpg`)).arrayBuffer()
    return btoa([...new Uint8Array(picture)].map((byte) => String.fromCharCode(byte)).join(''))
  },
}
