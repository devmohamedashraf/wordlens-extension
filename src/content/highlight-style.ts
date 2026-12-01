import type { HighlightStyle } from "../lib/prefs"

// CSS for saved-word highlights on the page itself (outside our shadow root,
// so it can't use the extension's CSS variables). Colours are semi-transparent
// so they read on both light and dark sites. No style changes the word's
// width, so turning highlights on never reflows the article.
export function highlightCss(cls: string, style: HighlightStyle, hue: number, chroma: number): string {
  const c = (l: number, k: number, a = 1) => `oklch(${l} ${+(chroma * k).toFixed(3)} ${hue} / ${a})`
  const base = `.${cls}{cursor:pointer;border-radius:3px;transition:background-color .15s,box-shadow .15s,color .15s;}`
  const tint = c(0.7, 1, 0.16)

  switch (style) {
    case "dotted":
      return (
        base +
        `.${cls}{text-decoration:underline dotted ${c(0.6, 1, 0.8)};text-decoration-thickness:2px;text-underline-offset:4px;}` +
        `.${cls}:hover,.${cls}.wl-hover{background-color:${tint};}`
      )
    case "underline":
      return (
        base +
        `.${cls}{text-decoration:underline solid ${c(0.56, 1)};text-decoration-thickness:2px;text-underline-offset:4px;}` +
        `.${cls}:hover,.${cls}.wl-hover{background-color:${tint};}`
      )
    case "highlighter": {
      const ink = c(0.78, 0.8, 0.5)
      const full = c(0.78, 0.8, 0.4)
      return (
        base +
        `.${cls}{border-radius:1px;background-image:linear-gradient(transparent 58%,${ink} 58%,${ink} 92%,transparent 92%);}` +
        `.${cls}:hover,.${cls}.wl-hover{background-image:linear-gradient(transparent 8%,${full} 8%,${full} 92%,transparent 92%);}`
      )
    }
    case "marker":
    default: {
      // box-shadow extends the wash past the letters without adding padding.
      const wash = c(0.78, 0.75, 0.32)
      const strong = c(0.74, 0.8, 0.5)
      return (
        base +
        `.${cls}{background-color:${wash};box-shadow:0 0 0 2px ${wash};}` +
        `.${cls}:hover,.${cls}.wl-hover{background-color:${strong};box-shadow:0 0 0 2px ${strong};}`
      )
    }
  }
}
