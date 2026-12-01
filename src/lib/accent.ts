// Accent colour for everything wordlens draws (cards, toolbar, popup,
// dashboard, page highlights). Each accent is a hue and chroma; src/accent.css
// derives every light and dark shade from these two numbers.

export interface Accent {
  id: string
  label: string
  hue: number
  chroma: number
  /** A representative colour for swatches. */
  swatch: string
}

export const ACCENTS: Accent[] = [
  { id: "violet", label: "Violet", hue: 277, chroma: 0.17, swatch: "#4a4fc4" },
  { id: "blue", label: "Blue", hue: 260, chroma: 0.19, swatch: "#2563eb" },
  { id: "teal", label: "Teal", hue: 196, chroma: 0.1, swatch: "#0f7c7e" },
  { id: "green", label: "Green", hue: 150, chroma: 0.12, swatch: "#2e7d46" },
  { id: "amber", label: "Amber", hue: 55, chroma: 0.14, swatch: "#b35c12" },
  { id: "rose", label: "Rose", hue: 2, chroma: 0.17, swatch: "#c0396a" },
  { id: "graphite", label: "Graphite", hue: 265, chroma: 0.02, swatch: "#3c404a" }
]

export const ACCENT_KEY = "accent"
export const DEFAULT_ACCENT = ACCENTS[0]

export const accentById = (id: unknown): Accent => ACCENTS.find((a) => a.id === id) ?? DEFAULT_ACCENT

export async function getAccent(): Promise<Accent> {
  const stored = await chrome.storage.local.get(ACCENT_KEY)
  return accentById(stored[ACCENT_KEY])
}

export async function setAccent(id: string): Promise<void> {
  await chrome.storage.local.set({ [ACCENT_KEY]: id })
}

export function applyAccent(el: HTMLElement, accent: Accent) {
  el.style.setProperty("--wl-h", String(accent.hue))
  el.style.setProperty("--wl-c", String(accent.chroma))
}

// Keep the accent variables on `el` in sync with the setting.
export function watchAccent(el: HTMLElement): () => void {
  applyAccent(el, DEFAULT_ACCENT)
  getAccent().then((a) => applyAccent(el, a)).catch(() => {})
  const onStorage = (changes: { [key: string]: chrome.storage.StorageChange }, area: string) => {
    if (area === "local" && changes[ACCENT_KEY]) applyAccent(el, accentById(changes[ACCENT_KEY].newValue))
  }
  chrome.storage.onChanged.addListener(onStorage)
  return () => chrome.storage.onChanged.removeListener(onStorage)
}
