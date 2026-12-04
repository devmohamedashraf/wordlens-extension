// Tailwind v4 gives its internal variables (--tw-shadow, --tw-border-style,
// --tw-ring-*, …) their starting values with `@property` rules. Chrome
// ignores `@property` inside a shadow root, so on web pages every shadow,
// ring and border utility in our overlay resolved to nothing (cards lost
// their outline and drop shadow). Tailwind's own fallback only switches on
// for old Safari/Firefox.
//
// This rebuilds the fallback from the same `@property` rules: every element
// in the shadow root gets each variable's initial value (or `initial` when it
// has none). Setting it on every element also keeps the variables from
// inheriting, matching `inherits: false`. It goes in Tailwind's lowest layer
// ("properties"), so utilities still win.
export function shadowPropertyFallbacks(css: string): string {
  const decls: string[] = []
  for (const m of css.matchAll(/@property\s+(--[\w-]+)\s*\{([^}]*)\}/g)) {
    const initial = /initial-value\s*:\s*([^;]+)/.exec(m[2])
    decls.push(`${m[1]}:${initial ? initial[1].trim() : "initial"}`)
  }
  if (!decls.length) return ""
  return `@layer properties{*,::before,::after,::backdrop{${decls.join(";")}}}`
}

// Tailwind sizes are in rem, and inside a shadow root rem still means the
// page's root font size: YouTube sets it to 10px, other sites to 18px or
// more, so the toolbar and cards changed size from site to site. Inside the
// overlay every rem becomes a fixed pixel size (1rem = 16px).
export function remToPx(css: string): string {
  return css.replace(/(?<![\w.#-])(-?\d*\.?\d+)rem\b/g, (_, n: string) => `${+(parseFloat(n) * 16).toFixed(4)}px`)
}

// The overlay's font: its own bundled Inter first (font.ts), under a name no
// page can redefine, then the usual fallbacks. Tailwind's `font-ui` (style.css)
// and the dashboard use the same stack.
export const UI_FONT_FAMILY = "wordlens Inter"
export const UI_FONT_STACK = `"${UI_FONT_FAMILY}",Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`

// Some sites scale the whole page with CSS `zoom` on <html> or <body> (0.9,
// 125%, …). Our host sits inside <body>, so the toolbar and cards were scaled
// with it, and placed off the selection too. Given the computed zoom of each
// ancestor, this is the zoom the host needs to come out at exactly 1.
export function counterZoom(ancestorZooms: string[]): string {
  let total = 1
  for (const z of ancestorZooms) {
    const n = z.trim().endsWith("%") ? parseFloat(z) / 100 : parseFloat(z)
    if (Number.isFinite(n) && n > 0) total *= n
  }
  return Math.abs(total - 1) < 1e-6 ? "1" : String(+(1 / total).toFixed(6))
}

// Inherited text properties still cross into a shadow root, so a site's
// `word-break`, `letter-spacing` or `line-height` reached our UI (Reddit's
// broke "Translate" over two lines). The host is reset with an inline
// `all: initial` (shadow.ts), which no page rule can beat; each mount then
// sets the text defaults our UI is drawn with, and sizes to its content
// instead of shrinking to the zero-width host.
export const MOUNT_CSS: string =
  "#wordlens-mount,#wl-card{direction:ltr;width:max-content;max-width:calc(100vw - 16px);" +
  `font-family:${UI_FONT_STACK};font-size:14px;font-weight:400;` +
  "line-height:1.5;letter-spacing:normal;word-spacing:normal;text-transform:none;text-align:start;white-space:normal;" +
  "word-break:normal;overflow-wrap:normal;color:#14161a;-webkit-font-smoothing:antialiased;text-size-adjust:100%}" +
  // Undo the site's own browser zoom (src/content/page-zoom.ts). On the
  // contents, not the mounts, so the mounts' page positions stay as set.
  "#wordlens-mount>*,#wl-card>*{zoom:var(--wl-ui-zoom,1)}"
