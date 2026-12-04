import { watchAccent } from "../lib/accent"
import { watchUiTheme } from "../lib/theme"
import cssText from "../style.css?inline"
import { loadUiFont } from "./font"
import { applyUiScale } from "./page-zoom"
import { counterZoom, MOUNT_CSS, remToPx, shadowPropertyFallbacks } from "./shadow-css"

let shadowHost: HTMLDivElement | null = null
let shadowRoot: ShadowRoot | null = null

// Single shadow root shared by the selection tooltip and the hover card, so
// page CSS never leaks in and our Tailwind never leaks out. Called each time
// the overlay opens.
export function getShadowRoot(): ShadowRoot {
  if (shadowRoot) {
    syncZoom()
    return shadowRoot
  }

  shadowHost = document.createElement("div")
  shadowHost.id = "wordlens-host"
  // The UI is English and always runs left to right, whatever the page's
  // direction. Text in a right-to-left language sets its own dir.
  shadowHost.dir = "ltr"
  // all:initial first, so no page rule (even `div { ... }`) styles the host.
  shadowHost.style.cssText =
    "all:initial;zoom:1;direction:ltr;unicode-bidi:isolate;position:absolute;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none"
  document.body.appendChild(shadowHost)
  syncZoom()
  applyUiScale(shadowHost)
  loadUiFont()
  watchUiTheme(shadowHost)
  watchAccent(shadowHost)

  shadowRoot = shadowHost.attachShadow({ mode: "open" })
  const style = document.createElement("style")
  style.textContent = remToPx(cssText + shadowPropertyFallbacks(cssText)) + MOUNT_CSS
  shadowRoot.appendChild(style)
  return shadowRoot
}

export function getShadowHost(): HTMLDivElement | null {
  return shadowHost
}

// Cancel any CSS `zoom` the page puts on <html> or <body>, so the overlay is
// drawn at its own size, and lined up with the selection, on every site.
// Checked each time the overlay opens, since a page can change it.
function syncZoom(): void {
  if (!shadowHost) return
  const ancestors: string[] = []
  for (let el = shadowHost.parentElement; el; el = el.parentElement) ancestors.push(getComputedStyle(el).zoom)
  const zoom = counterZoom(ancestors)
  if (shadowHost.style.zoom !== zoom) shadowHost.style.zoom = zoom
}
