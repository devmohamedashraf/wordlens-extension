// Browser zoom (Ctrl + / Ctrl −, per site or Chrome's default) scales
// everything on the page, our toolbar and cards included, so on a zoomed page
// they came out much bigger than anywhere else. Pinning them at 100% felt
// wrong the other way (a small card on a page zoomed to 175%), so they follow
// the zoom at half the rate: a page at 125% gets a card at 112%, at 150% one
// at 122%, at 200% one at 141%, and at 80% one at 89%. The OS display scale
// isn't browser zoom and still applies in full.
//
// Only the background service worker can read a tab's zoom (chrome.tabs), so
// the content script asks for it, and is told when it changes.

export interface GetPageZoomMessage {
  type: "wl-get-zoom"
}

export interface PageZoom {
  zoom: number // this tab's zoom factor (1 = 100%)
}

export interface PageZoomChangedMessage extends PageZoom {
  type: "wl-zoom-changed"
}

// How much of the page's zoom the overlay keeps, as an exponent: 0 would pin
// it at 100%, 1 would scale it like the page.
export const ZOOM_FOLLOW = 0.5

// The zoom to apply on top of the page's, so the overlay ends up at
// zoom^ZOOM_FOLLOW on screen.
export function overlayScale({ zoom }: PageZoom): number {
  if (!(zoom > 0)) return 1
  const scale = zoom ** (ZOOM_FOLLOW - 1)
  if (Math.abs(scale - 1) < 1e-3) return 1
  return Math.min(4, Math.max(0.25, +scale.toFixed(4)))
}
