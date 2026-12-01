import { handleLookup, type LookupMessage } from "../lib/api"
import type { OpenDashboardMessage } from "../lib/dashboard-link"
import type { PlayAudioMessage } from "../lib/tts"

const OFFSCREEN_URL = "offscreen.html"

async function ensureOffscreenDocument() {
  const has = await chrome.offscreen.hasDocument()
  if (has) return
  await chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK],
    justification: "Play word/sentence pronunciation audio outside the host page's CSP"
  })
}

// Content scripts run inside the host page and are subject to that page's
// CSP, which can silently block cross-origin <audio>. Routing playback
// through this offscreen document (a plain extension page) sidesteps that.
chrome.runtime.onMessage.addListener((msg: PlayAudioMessage, sender) => {
  if (msg?.type !== "wl-play-audio") return
  // Only react to the original request (sent from a tab's content script or
  // an extension page). Our own relay below has no sender.tab — ignoring it
  // here prevents re-triggering this same listener in an infinite loop.
  if (!sender.tab) return
  ensureOffscreenDocument().then(() => chrome.runtime.sendMessage(msg))
})

// Word lookups from content scripts (see lookupWord in src/lib/api.ts).
chrome.runtime.onMessage.addListener((msg: LookupMessage, _sender, sendResponse) => {
  if (msg?.type !== "wl-lookup") return
  handleLookup(msg).then(sendResponse)
  return true // keep the channel open for the async response
})

chrome.runtime.onMessage.addListener((msg: OpenDashboardMessage) => {
  if (msg?.type !== "wl-open-dashboard") return
  void chrome.tabs.create({ url: chrome.runtime.getURL(`dashboard.html#${msg.page}`) })
})
