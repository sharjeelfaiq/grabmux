/** What yt-dlp would say about a clip of three seconds, whose streams a test server has. */
export function videoInfo(base: string) {
  const format = (
    format_id: string,
    name: string,
    filesize: number,
    vcodec: string,
    acodec: string,
  ) => ({
    format_id,
    url: `${base}/${name}`,
    ext: name.split('.')[1],
    filesize,
    protocol: 'http',
    vcodec,
    acodec,
    ...(vcodec !== 'none' && { width: 320, height: 180, fps: 15 }),
  })
  return {
    _type: 'video',
    id: 'localvid_01',
    title: 'Local: clip',
    channel: 'Grabmux tests',
    upload_date: '20261224',
    duration: 3,
    // So the link of a playlist shows a list with this one video.
    playlist_title: 'Local list',
    playlist_channel: 'Grabmux tests',
    playlist_count: 1,
    extractor: 'youtube',
    extractor_key: 'Youtube',
    webpage_url: `${base}/watch`,
    formats: [
      format('140', 'aac.m4a', 25767, 'none', 'mp4a.40.2'),
      format('251', 'opus.webm', 23173, 'none', 'opus'),
      format('134', 'h264.mp4', 17001, 'avc1.42c00c', 'none'),
      format('243', 'vp9.webm', 22408, 'vp9', 'none'),
    ],
    subtitles: { en: [{ ext: 'srt', url: `${base}/en.srt`, name: 'English' }] },
  }
}

/** The same clip as TikTok would have it: whole files, one that no player opens, and the music alone. */
export function tikTokInfo(base: string) {
  const whole = { ext: 'mp4', protocol: 'http', acodec: 'aac', width: 180, height: 320 }
  const url = `${base}/whole.mp4`
  return {
    ...videoInfo(base),
    subtitles: {},
    id: '7300000000000000001',
    extractor: 'TikTok',
    extractor_key: 'TikTok',
    webpage_url: `${base}/watch`,
    formats: [
      {
        ...whole,
        format_id: 'bytevc2_1080p',
        url: `${base}/none.mp4`,
        vcodec: 'bytevc2',
        height: 1920,
        width: 1080,
      },
      {
        format_id: 'audio',
        url: `${base}/opus.webm`,
        ext: 'webm',
        protocol: 'http',
        vcodec: 'none',
        acodec: 'opus',
      },
      { ...whole, format_id: 'h264_540p', url, vcodec: 'h264', filesize: 43084 },
    ],
  }
}

/** The same clip as X would have it: named by its file, and a sound stream without a codec. */
export function xInfo(base: string) {
  const { formats, ...video } = videoInfo(base)
  const [aac, , h264] = formats
  return {
    ...video,
    ...{ subtitles: {}, channel: undefined, uploader: 'Kite Club' },
    ...{ id: '1800000000000000001', display_id: '1900000000000000001' },
    title: 'Kite Club - Local: clip',
    ...{ extractor: 'twitter', extractor_key: 'Twitter' },
    formats: [
      { ...aac, format_id: 'hls-audio-128000-Audio', ext: 'mp4', acodec: undefined, tbr: 128 },
      { ...h264, format_id: 'hls-2200' },
    ],
  }
}

/** A post with a photo between two videos, as Instagram would have it. */
export function postInfo(base: string) {
  const video = tikTokInfo(base)
  const part = (id: string, formats: object[]) => ({
    ...video,
    ...{ id, formats, title: 'Video by maker' },
    ...{ extractor: 'Instagram', extractor_key: 'Instagram' },
  })
  return {
    _type: 'playlist',
    id: 'CKitePost01',
    title: 'Post by maker',
    ...{ extractor: 'Instagram', extractor_key: 'Instagram' },
    webpage_url: `${base}/watch`,
    entries: [part('a1', video.formats), part('a2', []), part('a3', video.formats)],
  }
}
