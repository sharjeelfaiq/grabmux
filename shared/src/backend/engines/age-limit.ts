/**
 * A part of the plugin in keep-player.ts. When YouTube asks for the age, yt-dlp asks again as other
 * players of YouTube, because some of them do not check it. Grabmux takes the first answer: either
 * the account of the user may watch the video, or it is not saved. Then yt-dlp ends with the words
 * of YouTube, which classify-failure.ts knows.
 */
export const AGE_LIMIT = `
import contextlib


def age_limit():
    from yt_dlp.extractor.youtube import YoutubeIE

    # It is used only to choose those other players.
    YoutubeIE._is_agegated = staticmethod(lambda player_response: False)


with contextlib.suppress(Exception):
    age_limit()
`.trimStart()
