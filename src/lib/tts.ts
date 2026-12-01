// Shared by the content script (to send a play request) and the offscreen
// document (to actually build the request URL) — kept pure/dependency-free.
const TTS_BASE = "https://translate.googleapis.com/translate_tts"

// Google TTS caps each request at ~200 chars, so long sentences are chunked
// and played back to back.
export function buildTtsChunkUrls(text: string, lang: string): string[] {
  const clean = text.trim()
  if (!clean) return []
  const tl = lang || "en"
  const chunks = clean.match(/[\s\S]{1,190}(\s|$)/g) || [clean]
  return chunks
    .map((c) => c.trim())
    .filter(Boolean)
    .map((q) => `${TTS_BASE}?ie=UTF-8&client=gtx&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(q)}`)
}

export interface PlayAudioMessage {
  type: "wl-play-audio"
  text: string
  lang: string
  audioUrl?: string
  /** Optional request id; the offscreen player answers with
   *  `wl-audio-ended` carrying it once this request stops playing. */
  id?: string
}

export interface AudioEndedMessage {
  type: "wl-audio-ended"
  id: string
}

/** How far a request has played, 0 to 1 (sent a few times a second). */
export interface AudioProgressMessage {
  type: "wl-audio-progress"
  id: string
  progress: number
}
