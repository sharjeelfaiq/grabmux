# What FFmpeg has to do in Grabmux: join streams without changing them, put subtitles into a file,
# look into files, turn sound and cover pictures into another format, and read streams from the
# internet for live videos and parts of videos. Everything else is left out. Never add --enable-gpl or --enable-nonfree.
FFMPEG_OPTIONS=(
  --disable-autodetect
  --disable-debug
  --disable-doc
  --disable-ffplay
  --disable-avdevice
  --disable-hwaccels
  --enable-libmp3lame
  --enable-libopus
  --enable-libxml2
  --enable-openssl
  --enable-zlib
  --disable-indevs
  --disable-outdevs
  --disable-static
  --enable-shared
  --enable-small
  --disable-encoders
  --enable-encoder=ass,movtext,srt,ssa,subrip,text,webvtt
  --enable-encoder=aac,flac,libmp3lame,libopus,mjpeg,pcm_s16le,png
  --disable-decoders
  --enable-decoder=aac,aac_latm,ac3,av1,eac3,h264,hevc,mp3,opus,vorbis,vp8,vp9
  --enable-decoder=ass,mjpeg,movtext,srt,ssa,subrip,text,webvtt
  --enable-decoder=flac,pcm_s16le,png,webp
  --disable-muxers
  --enable-muxer=ass,ffmetadata,ipod,matroska,matroska_audio,mov,mp4,null,opus,srt,webm,webvtt
  --enable-muxer=adts,flac,flv,image2,lrc,mp3,mpegts,ogg,wav
  --disable-demuxers
  --enable-demuxer=aac,ass,concat,ffmetadata,matroska,mov,mp3,mpegts,ogg,srt,webvtt
  --enable-demuxer=flac,image2,image_jpeg_pipe,image_png_pipe,image_webp_pipe,lrc,wav
  --enable-demuxer=dash,eac3,flv,hls
  --disable-filters
  --enable-filter=aformat,anull,aresample,atrim,copy,crop,format,hflip,null,scale,transpose,trim,vflip
  --disable-protocols
  --enable-protocol=crypto,fd,file,http,httpproxy,https,pipe,tcp,tls
)
# An exact cut makes a part of the picture again. Android has its own encoder for H.264, and its
# decoder for AV1, because the one of FFmpeg needs a graphics chip. Android 10 may have none for AV1.
FFMPEG_ANDROID_OPTIONS=(
  --enable-jni
  --enable-mediacodec
  --enable-encoder=h264_mediacodec
  --enable-decoder=av1_mediacodec
)
