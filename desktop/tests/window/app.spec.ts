import { expect, test } from '@playwright/test'
import type { GrabmuxApi } from '../../../shared/src/api'
import { FIRST_PRESETS } from '../../../shared/src/facts/video/preset'
import { launchApp } from './launch'

test('connects the page to the backend and refuses wrong messages', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    const result = await page.evaluate(async () => {
      const { grabmux } = window as unknown as { grabmux: GrabmuxApi }
      const refused = await grabmux
        .setSettings({ defaultQuality: { kind: 'worst' } } as never)
        .then(() => 'accepted', String)
      return {
        names: Object.keys(grabmux).sort(),
        saved: await grabmux.setSettings({ defaultQuality: { kind: 'compatible' } }),
        refused,
        read: await grabmux.getSettings(),
      }
    })
    expect(result.names).toEqual([
      'addBackupVideos',
      'addLinksToQueue',
      'addListToQueue',
      'addPostToQueue',
      'addSession',
      'addTexts',
      'addToQueue',
      'allowData',
      'answerSending',
      'cancelDownload',
      'cancelInQueue',
      'changeCollections',
      'changeGroup',
      'changeInQueue',
      'changeKeptList',
      'channelTabs',
      'checkAppUpdate',
      'checkEngines',
      'checkSpace',
      'chooseBackupFolder',
      'chooseSaveFolder',
      'chooseSound',
      'clearHistory',
      'clearRemembered',
      'closeList',
      'closeOutage',
      'closeSending',
      'copyAiSetup',
      'copyAppsAddress',
      'copyCrashes',
      'copyForFriend',
      'copyLink',
      'copyTerminalLine',
      'copyText',
      'countFailedAgain',
      'deleteFiles',
      'deleteProxy',
      'deleteSavedFiles',
      'deleteSession',
      'deleteSignInFile',
      'deleteTexts',
      'deleteUnfinished',
      'downloadAppUpdate',
      'endCutOff',
      'endHint',
      'fileNameOf',
      'findBelowVideos',
      'findDrive',
      'findInTexts',
      'findSponsors',
      'finishRecording',
      'forgetBotCheck',
      'forgetDevice',
      'forgetRemoved',
      'getAbout',
      'getAiActivity',
      'getAiSetup',
      'getAppUpdate',
      'getBackupWork',
      'getCollections',
      'getDevices',
      'getEngines',
      'getFailed',
      'getHealth',
      'getHint',
      'getHistory',
      'getKeptLists',
      'getKeptTexts',
      'getNews',
      'getOutage',
      'getPicture',
      'getProxy',
      'getQueue',
      'getQueuedVideo',
      'getRemembered',
      'getSavedSubtitles',
      'getSession',
      'getSettings',
      'getSubtitleLines',
      'getTerminalSetup',
      'getText',
      'getUnfinished',
      'getWordsBelow',
      'hintShown',
      'installAppUpdate',
      'installEngines',
      'keepList',
      'keepPlace',
      'liftSpeedLimit',
      'lookAtSounds',
      'lookForNew',
      'mergeAgain',
      'moreOfList',
      'moveInQueue',
      'newsSeen',
      'noteCrash',
      'noteForHints',
      'onDownloadEvent',
      'onLinkWaiting',
      'onOpenPage',
      'onQueueChange',
      'onSending',
      'onSound',
      'openBackup',
      'openDownload',
      'openExtension',
      'openFeedback',
      'openFromHistory',
      'openLicence',
      'openLinkBelow',
      'openLinkFile',
      'openList',
      'openRemembered',
      'openReport',
      'openRestore',
      'openSending',
      'openSeveral',
      'openWebsite',
      'pauseKeptList',
      'readClipboard',
      'readDetails',
      'readListVideo',
      'remindOfQueue',
      'removeFailed',
      'removeFromHistory',
      'removeFromQueue',
      'removeKeptList',
      'removePlanned',
      'renameSaved',
      'resetSaveFolder',
      'restoreHistory',
      'restoreQueue',
      'retryFailed',
      'retryInQueue',
      'saveBackup',
      'saveInDrive',
      'saveLink',
      'saveLinks',
      'saveProxy',
      'saveRecording',
      'saveText',
      'scheduleQueue',
      'search',
      'setSettings',
      'showAiFile',
      'showLog',
      'showNew',
      'skipNew',
      'startBackup',
      'startDownload',
      'startQueue',
      'startRestore',
      'stopAiSaves',
      'stopBackup',
      'stopLooking',
      'stopSearch',
      'stopText',
      'stopTexts',
      'takeCopiedLink',
      'takeLink',
      'takeLinkFile',
      'testConnection',
      'tryFailedAgain',
      'useEngineChannel',
      'usePreviousEngine',
      'waitForPlanned',
    ])
    expect(result.saved).toEqual({
      saveFolder: expect.stringMatching(/^[A-Z]:\\/),
      defaultQuality: { kind: 'compatible' },
      defaultContainer: 'mp4',
      presets: FIRST_PRESETS,
      defaultPreset: null,
      noticeRead: false,
      storyNoticeRead: false,
      aiApps: false,
      aiSavedVideos: false,
      keepTexts: true,
      showSubtitles: false,
      watchLanguage: null,
      subtitleSize: 'normal',
      renewsItself: false,
      renewalOffered: false,
      hiddenNoticeRead: false,
      windowZoom: 0,
      whenClosed: 'ask',
      sponsorParts: 'off',
      sponsorKinds: ['sponsor', 'selfpromo', 'interaction'],
      sponsorNoticeRead: false,
      theme: 'system',
      wallpaperColours: false,
      notifications: true,
      sounds: true,
      notificationSound: 'two-lines',
      statusBar: true,
      sharePanel: true,
      copiedLinks: 'fill',
      onlyFreeConnection: false,
      proxy: 'system',
      onlyIPv4: false,
      severalPieces: true,
      untestedSites: true,
      speedLimit: null,
      fileDetails: true,
      chapters: true,
      soundCover: 'whole',
      videoCover: false,
      subtitleLanguages: [],
      subtitleFormat: 'srt',
      embedSubtitles: false,
      fileName: 'title',
      idInName: true,
      fileDate: 'saved',
      siteFolders: false,
      channelFolders: false,
      listFolders: true,
      shortAlbumNames: false,
      saveFolderFound: true,
      saveFolderIsUsual: true,
      saveFolderDrive: null,
    })
    expect(result.refused).toContain('refused')
    expect(result.read).toEqual(result.saved)
  } finally {
    await app.close()
  }
})

test('saves the folder chosen in the Windows picker', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await app.evaluate(({ dialog }) => {
      dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: ['D:\\Chosen'] })
    })
    const saveFolder = await page.evaluate(async () => {
      const { grabmux } = window as unknown as { grabmux: GrabmuxApi }
      await grabmux.chooseSaveFolder()
      return (await grabmux.getSettings()).saveFolder
    })
    expect(saveFolder).toBe('D:\\Chosen')
  } finally {
    await app.close()
  }
})

test('opens a safe Grabmux window', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await expect(page).toHaveTitle('Grabmux')
    await expect(page.getByLabel('Video link')).toBeVisible()

    // Its dictionaries would come from Google.
    const checksSpelling = await app.evaluate(({ session }) =>
      session.defaultSession.isSpellCheckerEnabled(),
    )
    expect(checksSpelling).toBe(false)

    // The page has no Node.js, cannot connect out and cannot leave the app.
    expect(await page.evaluate(() => typeof (globalThis as { require?: unknown }).require)).toBe(
      'undefined',
    )
    const blockedBy = await page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          document.addEventListener('securitypolicyviolation', (event) =>
            resolve(event.violatedDirective),
          )
          fetch('https://example.invalid/').catch(() => undefined)
        }),
    )
    expect(blockedBy).toBe('connect-src')

    const address = page.url()
    await page.evaluate(() => {
      window.open('https://example.invalid/')
      location.href = 'https://example.invalid/'
    })
    await page.waitForTimeout(300)
    expect(page.url()).toBe(address)
    expect(app.windows()).toHaveLength(1)
  } finally {
    await app.close()
  }
})
