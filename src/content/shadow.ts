import { watchAccent } from "../lib/accent"
import { watchUiTheme } from "../lib/theme"
import cssText from "../style.css?inline"
import { MOUNT_CSS, remToPx, shadowPropertyFallbacks } from "./shadow-css"

let shadowHost: HTMLDivElement | null = null
let shadowRoot: ShadowRoot | null = null

// Single shadow root shared by the selection tooltip and the hover card, so
// page CSS never leaks in and our Tailwind never leaks out.
export function getShadowRoot(): ShadowRoot {
  if (shadowRoot) return shadowRoot

  shadowHost = document.createElement("div")
  shadowHost.id = "wordlens-host"
  // The UI is English and always runs left to right, whatever the page's
  // direction. Text in a right-to-left language sets its own dir.
  shadowHost.dir = "ltr"
  // all:initial first, so no page rule (even `div { ... }`) styles the host.
  shadowHost.style.cssText =
    "all:initial;direction:ltr;unicode-bidi:isolate;position:absolute;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none"
  document.body.appendChild(shadowHost)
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
