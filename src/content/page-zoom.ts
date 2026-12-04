import { overlayScale, type GetPageZoomMessage, type PageZoom, type PageZoomChangedMessage } from "../lib/page-zoom"

// See src/lib/page-zoom.ts. The scale reaches the overlay as the
// --wl-ui-zoom variable on the shadow host, which MOUNT_CSS turns into a
// `zoom` on the toolbar and cards (not on their positioned mounts, so they
// stay anchored to the selection).

let scale = 1

export function uiScale(): number {
  return scale
}

export function applyUiScale(host: HTMLElement | null = document.getElementById("wordlens-host")): void {
  host?.style.setProperty("--wl-ui-zoom", String(scale))
}

function update(zoom: PageZoom | undefined) {
  if (!zoom) return
  scale = overlayScale(zoom)
  applyUiScale()
}

function onMessage(msg: PageZoomChangedMessage) {
  if (msg?.type === "wl-zoom-changed") update(msg)
}

// Start following the tab's zoom. Returns a function that stops.
export function watchPageZoom(): () => void {
  try {
    chrome.runtime.onMessage.addListener(onMessage)
    const ask: GetPageZoomMessage = { type: "wl-get-zoom" }
    chrome.runtime
      .sendMessage(ask)
      .then(update)
      .catch(() => {})
  } catch {
    // Cut off from a reloaded extension: stay at 1.
  }
  return () => {
    try {
      chrome.runtime.onMessage.removeListener(onMessage)
    } catch {
      // Same.
    }
  }
}
