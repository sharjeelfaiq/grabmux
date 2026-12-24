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
    duration: 3,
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
