// Theme for the extension's own UI on pages (toolbar, cards) and in the popup.
// The dashboard has its own, separate switch (see src/dashboard).

export type UiTheme = "system" | "light" | "dark"

const KEY = "uiTheme"
const THEMES: UiTheme[] = ["system", "light", "dark"]

export async function getUiTheme(): Promise<UiTheme> {
  const stored = await chrome.storage.local.get(KEY)
  return THEMES.includes(stored[KEY] as UiTheme) ? (stored[KEY] as UiTheme) : "system"
}

export async function setUiTheme(theme: UiTheme): Promise<void> {
  await chrome.storage.local.set({ [KEY]: theme })
}

export function resolveTheme(theme: UiTheme): "light" | "dark" {
  if (theme !== "system") return theme
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

// Keep `data-theme` on `el` in sync with the setting and, for "system", with
// the OS. Tailwind's `dark:` variant keys off this attribute (src/style.css).
export function watchUiTheme(el: HTMLElement): () => void {
  let theme: UiTheme = "system"
  const apply = () => {
    el.dataset.theme = resolveTheme(theme)
  }
  apply()
  getUiTheme().then((t) => {
    theme = t
    apply()
  }).catch(() => {})

  const media = matchMedia("(prefers-color-scheme: dark)")
  const onMedia = () => apply()
  media.addEventListener("change", onMedia)
  const onStorage = (changes: { [key: string]: chrome.storage.StorageChange }, area: string) => {
    if (area !== "local" || !changes[KEY]) return
    theme = THEMES.includes(changes[KEY].newValue as UiTheme) ? (changes[KEY].newValue as UiTheme) : "system"
    apply()
  }
  chrome.storage.onChanged.addListener(onStorage)
  return () => {
    media.removeEventListener("change", onMedia)
    chrome.storage.onChanged.removeListener(onStorage)
  }
}
