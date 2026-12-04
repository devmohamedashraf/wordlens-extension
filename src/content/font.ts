import latinExt from "@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2?inline"
import latin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?inline"

import { UI_FONT_FAMILY } from "./shadow-css"

// The overlay draws in its own copy of Inter, under a name no page uses.
//
// Asking for plain `Inter` made the toolbar and cards look a different size
// from site to site: a shadow root uses the page's @font-face rules, so a
// site that ships its own "Inter" (another version or a cut-down subset)
// replaced ours, and everywhere else it came down to whatever the reader had
// installed (Inter, SF Pro, Segoe UI, Cantarell, …), each with a different
// x-height at the same pixel size.
//
// Chrome ignores @font-face inside a shadow root, so the faces are added to
// the document's font set. They are built from bytes bundled in this script,
// not a URL: no file is exposed to pages, and a page's Content-Security-Policy
// (font-src) can't block them. Latin and Latin Extended are bundled; other
// scripts (Cyrillic, Greek, Arabic, CJK, …) fall through to the system fonts
// later in the font stack.
const FACES = [
  { data: latin, range: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" },
  { data: latinExt, range: "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF" }
]

let added = false

function bytes(dataUrl: string): Uint8Array<ArrayBuffer> {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(",") + 1))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

// Called when the overlay first opens, so pages where nothing is selected
// never decode the font.
export function loadUiFont(): void {
  if (added || typeof FontFace === "undefined") return
  added = true
  for (const { data, range } of FACES) {
    try {
      const face = new FontFace(UI_FONT_FAMILY, bytes(data).buffer, {
        weight: "100 900",
        style: "normal",
        unicodeRange: range,
        display: "block"
      })
      document.fonts.add(face)
      face.load().catch(() => {})
    } catch {
      // Without it the font stack falls back to Inter or the system UI font.
    }
  }
}
