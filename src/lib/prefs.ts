// Small UI preferences kept in chrome.storage.local.

const RECENT_KEY = "recentLangs"
const RECENT_MAX = 3

export async function getRecentLangs(): Promise<string[]> {
  const stored = await chrome.storage.local.get(RECENT_KEY)
  const list = stored[RECENT_KEY]
  return Array.isArray(list) ? list.filter((l): l is string => typeof l === "string").slice(0, RECENT_MAX) : []
}

// Most recent first, no duplicates.
export async function pushRecentLang(lang: string): Promise<string[]> {
  const next = [lang, ...(await getRecentLangs()).filter((l) => l !== lang)].slice(0, RECENT_MAX)
  await chrome.storage.local.set({ [RECENT_KEY]: next })
  return next
}

// ── What appears when you select text ──────────────────────────────────────

export type SelectionStyle = "toolbar" | "chip" | "peek" | "direct"
export const SELECTION_STYLES: { id: SelectionStyle; label: string; help: string }[] = [
  { id: "toolbar", label: "Action toolbar", help: "Translate, save, listen and more, one click each." },
  { id: "chip", label: "Brand chip", help: "One small button. Click it to open the card." },
  { id: "peek", label: "Instant peek", help: "The translation appears straight away in a small pill." },
  { id: "direct", label: "Open the card right away", help: "No button. Every selection opens the full card." }
]
const SELECTION_KEY = "selectionStyle"
const LEGACY_DIRECT_KEY = "openCardDirectly" // older boolean setting

export async function getSelectionStyle(): Promise<SelectionStyle> {
  const stored = await chrome.storage.local.get([SELECTION_KEY, LEGACY_DIRECT_KEY])
  const value = stored[SELECTION_KEY]
  if (SELECTION_STYLES.some((s) => s.id === value)) return value as SelectionStyle
  return stored[LEGACY_DIRECT_KEY] === true ? "direct" : "toolbar"
}

export async function setSelectionStyle(style: SelectionStyle): Promise<void> {
  await chrome.storage.local.set({ [SELECTION_KEY]: style })
}

// ── How saved words look on pages ──────────────────────────────────────────

export type HighlightStyle = "dotted" | "underline" | "marker" | "highlighter"
export const HIGHLIGHT_STYLES: { id: HighlightStyle; label: string }[] = [
  { id: "dotted", label: "Dotted" },
  { id: "underline", label: "Underline" },
  { id: "marker", label: "Marker" },
  { id: "highlighter", label: "Highlighter" }
]
export const HIGHLIGHT_KEY = "highlightStyle"

export async function getHighlightStyle(): Promise<HighlightStyle> {
  const stored = await chrome.storage.local.get(HIGHLIGHT_KEY)
  const value = stored[HIGHLIGHT_KEY]
  return HIGHLIGHT_STYLES.some((s) => s.id === value) ? (value as HighlightStyle) : "marker"
}

export async function setHighlightStyle(style: HighlightStyle): Promise<void> {
  await chrome.storage.local.set({ [HIGHLIGHT_KEY]: style })
}
