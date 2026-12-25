export default {
  addListener: () => ({ remove: () => undefined }),
  folders: () => ({ files: '/files', work: '/work', cache: '/cache', programs: '/programs' }),
  describeFolder: () => Promise.resolve({ name: 'Holiday videos' }),
  setButtonsForDark: () => Promise.resolve(),
  shareVideo: () => Promise.resolve(),
}
