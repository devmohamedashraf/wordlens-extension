import { buildTtsChunkUrls, type AudioEndedMessage, type AudioProgressMessage, type PlayAudioMessage } from "../lib/tts"

// This runs as a chrome.offscreen document: an extension page with the
// extension's own (unrestricted) CSP, not the host webpage's. Audio played
// here is never blocked by a website's media-src/connect-src policy, which
// is what silently broke playback from the content-script popover.

let currentAudio: HTMLAudioElement | null = null
// Settles the wait in playUrl when audio is stopped early: a paused element
// never fires "ended", so without this the wait would hang forever.
let cancelCurrent: (() => void) | null = null

function stopCurrentAudio() {
  currentAudio?.pause()
  currentAudio = null
  cancelCurrent?.()
  cancelCurrent = null
}

// Called with how far this one file has played, 0 to 1.
type OnProgress = (fraction: number) => void

async function playUrl(url: string, onProgress?: OnProgress): Promise<void> {
  stopCurrentAudio()
  const audio = new Audio(url)
  currentAudio = audio
  if (onProgress) {
    audio.addEventListener("timeupdate", () => {
      if (audio.duration > 0) onProgress(Math.min(1, audio.currentTime / audio.duration))
    })
  }
  await audio.play()
  await new Promise<void>((resolve) => {
    cancelCurrent = resolve
    audio.addEventListener("ended", () => resolve(), { once: true })
    audio.addEventListener("error", () => resolve(), { once: true })
  })
  if (currentAudio === audio) {
    currentAudio = null
    cancelCurrent = null
  }
}

// Bumped per request so an in-flight multi-chunk TTS sequence stops issuing
// further chunks once a newer play request supersedes it.
let playGeneration = 0

async function playTts(text: string, lang: string, gen: number, report: OnProgress) {
  const urls = buildTtsChunkUrls(text, lang)
  // Long text is several files; count each as an equal share of the whole.
  for (const [i, url] of urls.entries()) {
    if (gen !== playGeneration) return
    try {
      await playUrl(url, (f) => report((i + f) / urls.length))
    } catch {
      break
    }
  }
}

// Tell pages that showed a "playing" state for a request that it's over.
function announceProgress(id: string | undefined, progress: number) {
  if (!id) return
  const msg: AudioProgressMessage = { type: "wl-audio-progress", id, progress }
  chrome.runtime.sendMessage(msg).catch(() => {})
}

function announceEnded(id?: string) {
  if (!id) return
  const msg: AudioEndedMessage = { type: "wl-audio-ended", id }
  chrome.runtime.sendMessage(msg).catch(() => {})
}

async function play(msg: PlayAudioMessage, gen: number) {
  const report: OnProgress = (p) => announceProgress(msg.id, p)
  if (msg.audioUrl) {
    try {
      await playUrl(msg.audioUrl, report)
      return
    } catch {
      // fall through to TTS
    }
  }
  await playTts(msg.text, msg.lang, gen, report)
}

async function handlePlay(msg: PlayAudioMessage) {
  const gen = ++playGeneration
  stopCurrentAudio()
  try {
    await play(msg, gen)
  } finally {
    announceEnded(msg.id)
  }
}

// A request reaches this page twice once it exists: straight from the sender
// and relayed by the background worker. Playing both made the second cut off
// the first, which then reported "ended" while the sound was still going.
const handled = new Set<string>()

chrome.runtime.onMessage.addListener((msg: PlayAudioMessage) => {
  if (msg?.type !== "wl-play-audio") return
  if (msg.id) {
    if (handled.has(msg.id)) return
    handled.add(msg.id)
    if (handled.size > 50) handled.delete(handled.values().next().value!)
  }
  handlePlay(msg)
})
