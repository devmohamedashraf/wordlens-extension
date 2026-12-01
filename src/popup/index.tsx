import { Monitor, Moon, Settings, Sun } from "lucide-react"
import { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"

import { LanguagePicker, Picker } from "../components/picker"
import { getTargetLang, setTargetLang } from "../lib/api"
import { isRtlLanguage } from "../lib/languages"
import { getRecentLangs, getSelectionStyle, pushRecentLang, setSelectionStyle, type SelectionStyle } from "../lib/prefs"
import { isSiteAllowed, normalizeSite, setSiteEnabled } from "../lib/sites"
import { getSavedWords, type SavedWord } from "../lib/store"
import { watchAccent } from "../lib/accent"
import { getUiTheme, setUiTheme, watchUiTheme, type UiTheme } from "../lib/theme"

import "../style.css"

// "This site first": the page you're on and its switch, then the two
// settings people change most, then the last few saved words.

const RECENT_COUNT = 3
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--wl-accent)"
const THEME_ORDER: UiTheme[] = ["system", "light", "dark"]
// Short names; the popup has little room.
const SELECTION_OPTIONS = [
  { id: "toolbar", label: "Action toolbar" },
  { id: "chip", label: "Brand chip" },
  { id: "peek", label: "Instant peek" },
  { id: "direct", label: "Full card" }
]
const THEME_LABEL: Record<UiTheme, string> = { system: "Match system", light: "Light", dark: "Dark" }

watchUiTheme(document.documentElement)
watchAccent(document.documentElement)

const openDashboard = (page: "words" | "settings") => {
  chrome.tabs.create({ url: chrome.runtime.getURL(`dashboard.html#${page}`) })
  window.close()
}

const hostOf = (url: string) => {
  try {
    return normalizeSite(new URL(url).hostname)
  } catch {
    return null
  }
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200 ${FOCUS} ${
        checked ? "bg-(--wl-accent) dark:bg-(--wl-accent)" : "bg-[#d5d7dd] dark:bg-[#3a3b41]"
      }`}>
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-[left] duration-200 ${
          checked ? "left-[18px]" : "left-0.5"
        }`}
      />
    </button>
  )
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid h-[30px] w-[30px] place-items-center rounded-full text-[#5d6270] transition-colors hover:bg-[#f1f2f5] hover:text-[#14161a] dark:text-[#a3a5ac] dark:hover:bg-[#26282d] dark:hover:text-[#ececee] ${FOCUS}`}>
      {children}
    </button>
  )
}

interface ActiveSite {
  host: string
  favicon?: string
}

function Popup() {
  const [site, setSite] = useState<ActiveSite | null>(null)
  const [siteReady, setSiteReady] = useState(false)
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [words, setWords] = useState<SavedWord[] | null>(null)
  const [lang, setLang] = useState<string | null>(null)
  const [recent, setRecent] = useState<string[]>([])
  const [selStyle, setSelStyle] = useState<SelectionStyle | null>(null)
  const [theme, setTheme] = useState<UiTheme>("system")
  const [menuOpen, setMenuOpen] = useState(false)
  const [faviconFailed, setFaviconFailed] = useState(false)

  useEffect(() => {
    getTargetLang().then(setLang)
    getRecentLangs().then(setRecent)
    getSelectionStyle().then(setSelStyle)
    getUiTheme().then(setTheme)
    getSavedWords().then(setWords)
    chrome.tabs.query({ active: true, currentWindow: true }).then(async ([tab]) => {
      const host = tab?.url && /^https?:/.test(tab.url) ? hostOf(tab.url) : null
      if (host) {
        setSite({ host, favicon: tab?.favIconUrl })
        setAllowed(await isSiteAllowed(host))
      }
      setSiteReady(true)
    })

    const onChange = (changes: { [key: string]: chrome.storage.StorageChange }, area: string) => {
      if (area !== "local") return
      if (changes.savedWords) setWords((changes.savedWords.newValue as SavedWord[]) || [])
      if (changes.targetLang?.newValue) setLang(changes.targetLang.newValue as string)
    }
    chrome.storage.onChanged.addListener(onChange)
    return () => chrome.storage.onChanged.removeListener(onChange)
  }, [])

  const toggleSite = async (next: boolean) => {
    if (!site) return
    setAllowed(next)
    await setSiteEnabled(site.host, next)
    setAllowed(await isSiteAllowed(site.host))
  }

  const pickLang = (next: string) => {
    setLang(next)
    setTargetLang(next)
    pushRecentLang(next).then(setRecent).catch(() => {})
  }

  const cycleTheme = () => {
    const next = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length]
    setTheme(next)
    void setUiTheme(next)
  }

  const savedHere = site && words ? words.filter((w) => hostOf(w.sourceUrl) === site.host).length : 0
  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor

  return (
    <div
      // Room for the language menu to open inside the popup window.
      style={{ minHeight: menuOpen ? 520 : undefined }}
      className="w-[340px] bg-white font-[Inter,system-ui,sans-serif] text-[#14161a] antialiased dark:bg-[#17181b] dark:text-[#ececee]">
      <div className="flex flex-col gap-1 p-1.5">
        <header className="flex items-center gap-0.5 py-1.5 pr-1 pl-2.5">
          <span className="text-[15px] font-bold tracking-tight">
            word
            <span className="rounded-[3px] bg-(--wl-marker) px-[3px] dark:bg-(--wl-marker)">lens</span>
          </span>
          <span className="ml-auto" />
          <IconButton label={`Theme: ${THEME_LABEL[theme]}`} onClick={cycleTheme}>
            <ThemeIcon size={15} aria-hidden="true" />
          </IconButton>
          <IconButton label="Settings" onClick={() => openDashboard("settings")}>
            <Settings size={15} aria-hidden="true" />
          </IconButton>
        </header>

        {/* This site */}
        <div className="min-h-[56px] rounded-xl bg-[#f5f6f8] px-3.5 py-3 dark:bg-[#222327]">
          {!siteReady ? null : site ? (
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-lg bg-white text-[13px] font-bold shadow-[0_0_0_1px_rgba(20,22,26,0.08)] dark:bg-[#2d2e33] dark:shadow-none">
                {site.favicon && !faviconFailed ? (
                  <img src={site.favicon} alt="" className="h-4 w-4" onError={() => setFaviconFailed(true)} />
                ) : (
                  site.host[0].toUpperCase()
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold" title={site.host}>{site.host}</div>
                <div
                  className={`text-xs font-medium ${
                    allowed ? "text-[#1d7a4a] dark:text-[#6fd39b]" : "text-[#5d6270] dark:text-[#a3a5ac]"
                  }`}>
                  {allowed === null
                    ? " "
                    : allowed
                      ? `On${savedHere ? ` · ${savedHere} saved here` : " · select any word"}`
                      : "Off on this site"}
                </div>
              </div>
              {allowed !== null && <Switch checked={allowed} onChange={toggleSite} label={`wordlens on ${site.host}`} />}
            </div>
          ) : (
            <div>
              <div className="text-sm font-semibold">Nothing to read here</div>
              <div className="text-xs text-[#5d6270] dark:text-[#a3a5ac]">wordlens works on regular web pages.</div>
            </div>
          )}
        </div>

        {/* Settings people change most */}
        <div className="flex flex-col gap-2.5 rounded-xl bg-[#f5f6f8] px-3.5 py-3 dark:bg-[#222327]">
          <div className="relative flex items-center">
            <span className="text-[13px] text-[#3c404a] dark:text-[#d6d7dc]">Translate into</span>
            <span className="ml-auto">
              <LanguagePicker
                label="Translate into"
                value={lang ?? ""}
                disabled={!lang}
                triggerLabel={lang ? undefined : "…"}
                recent={recent}
                align="right"
                onChange={pickLang}
                onOpenChange={setMenuOpen}
              />
            </span>
          </div>
          <div className="flex items-center">
            <span className="text-[13px] text-[#3c404a] dark:text-[#d6d7dc]">On selection</span>
            <span className="ml-auto" />
            {selStyle !== null && (
              <Picker
                label="When you select text"
                value={selStyle}
                align="right"
                options={SELECTION_OPTIONS}
                onOpenChange={setMenuOpen}
                onChange={(next) => {
                  setSelStyle(next as SelectionStyle)
                  void setSelectionStyle(next as SelectionStyle)
                }}
              />
            )}
          </div>
        </div>

        {/* Recently saved */}
        {words && words.length > 0 && (
          <>
            <p className="mt-2 mb-0.5 px-3.5 text-xs font-semibold text-[#5d6270] dark:text-[#a3a5ac]">Recently saved</p>
            <ul>
              {words.slice(0, RECENT_COUNT).map((w) => (
                <li key={w.id} className="flex items-baseline gap-3 rounded-[10px] px-3.5 py-2">
                  <span className="min-w-0 truncate text-sm font-semibold">{w.word}</span>
                  <span
                    lang={w.targetLang}
                    dir={isRtlLanguage(w.targetLang) ? "rtl" : undefined}
                    className="ml-auto max-w-[55%] min-w-0 truncate text-sm font-bold text-(--wl-accent-ink) dark:text-(--wl-accent-ink)">
                    {w.translation}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="flex items-center gap-2 px-0.5 pt-1 pb-0.5">
          <span className="pl-3 text-xs text-[#5d6270] dark:text-[#a3a5ac]">
            {words === null ? "" : words.length === 0 ? "Nothing saved yet" : `${words.length} saved`}
          </span>
          <button
            type="button"
            onClick={() => openDashboard("words")}
            className={`ml-auto h-9 rounded-[10px] bg-(--wl-accent) px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-(--wl-accent-hover) dark:bg-(--wl-accent) dark:text-[#0e0f11] dark:hover:bg-(--wl-accent-hover) ${FOCUS}`}>
            Open library
          </button>
        </div>
      </div>
    </div>
  )
}

createRoot(document.getElementById("root")!).render(<Popup />)
