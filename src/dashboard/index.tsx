import { Check, ChevronDown, Coffee, Copy, ExternalLink, Moon, Play, Search, Square, Sun, Trash2, Volume2 } from "lucide-react"
import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react"
import { createRoot } from "react-dom/client"

import { getTargetLang, playAudio, setTargetLang } from "../lib/api"
import { isRtlLanguage, LANGUAGES, languageLabel } from "../lib/languages"
import type { AudioEndedMessage, AudioProgressMessage } from "../lib/tts"
import { LanguagePicker, Picker } from "../components/picker"
import {
  HIGHLIGHT_STYLES,
  SELECTION_STYLES,
  getHighlightStyle,
  getRecentLangs,
  getSelectionStyle,
  pushRecentLang,
  setHighlightStyle,
  setSelectionStyle,
  type HighlightStyle,
  type SelectionStyle
} from "../lib/prefs"
import {
  addSite,
  getSiteSettings,
  normalizeSite,
  removeSite,
  setSiteMode,
  type SiteList,
  type SiteMode,
  type SiteSettings
} from "../lib/sites"
import { getSavedWords, removeSavedWord, setSavedWords, type SavedWord } from "../lib/store"
import { getUiTheme, setUiTheme, type UiTheme } from "../lib/theme"

import { ACCENTS, getAccent, setAccent, watchAccent } from "../lib/accent"

import "./dashboard.css"

watchAccent(document.documentElement)

// ── Helpers ────────────────────────────────────────────────────────────────

type Page = "library" | "settings"
type Kind = NonNullable<SavedWord["kind"]>

// "words" and "overview" are older links (popup, cards) that mean the library.
const pageFromHash = (): Page => (window.location.hash === "#settings" ? "settings" : "library")

const DAY = 864e5
const dayKey = (t: number | string = Date.now()) => new Date(t).toLocaleDateString("en-CA")
const hostOf = (url: string) => {
  try {
    return normalizeSite(new URL(url).hostname)
  } catch {
    return null
  }
}
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
// Entries saved before kinds existed are words, or phrases if they have spaces.
const kindOf = (w: SavedWord): Kind => w.kind ?? (/\s/.test(w.word.trim()) ? "phrase" : "word")
const KIND_LABEL: Record<Kind, string> = { word: "Word", phrase: "Phrase", passage: "Passage" }

function dayLabel(timestamp: string): string {
  const d = new Date(timestamp)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diff = Math.floor((today.getTime() - new Date(d).setHours(0, 0, 0, 0)) / DAY)
  if (diff <= 0) return "Today"
  if (diff === 1) return "Yesterday"
  if (diff < 7) return "Earlier this week"
  if (d.getFullYear() === today.getFullYear()) return d.toLocaleDateString([], { month: "long" })
  return d.toLocaleDateString([], { month: "long", year: "numeric" })
}

function exportWords(words: SavedWord[]) {
  const blob = new Blob([JSON.stringify(words, null, 2)], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `wordlens-export-${dayKey()}.json`
  a.click()
  URL.revokeObjectURL(url)
}

function parseImport(text: string, existing: SavedWord[]): SavedWord[] {
  const parsed = JSON.parse(text)
  if (!Array.isArray(parsed)) throw new Error("not an array")
  const existingIds = new Set(existing.map((w) => w.id))
  return parsed
    .filter((p) => p && typeof p.word === "string" && typeof p.translation === "string")
    .map((p) => ({
      id: !p.id || existingIds.has(p.id) ? crypto.randomUUID() : p.id,
      word: p.word,
      translation: p.translation,
      definition: p.definition ?? "",
      phonetic: p.phonetic ?? "",
      sentence: p.sentence ?? "",
      sourceLang: p.sourceLang ?? "",
      targetLang: p.targetLang ?? "en",
      audioUrl: p.audioUrl ?? "",
      sourceUrl: p.sourceUrl ?? "",
      pageTitle: p.pageTitle ?? "",
      timestamp: p.timestamp ?? new Date().toISOString(),
      ...(["word", "phrase", "passage"].includes(p.kind) ? { kind: p.kind } : {})
    }))
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

// The dashboard's own theme: an explicit choice in localStorage wins,
// otherwise follow the system. Separate from the cards/popup theme.
const storedTheme = localStorage.getItem("theme")
document.documentElement.dataset.theme =
  storedTheme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
const isDark = () => document.documentElement.dataset.theme === "dark"

// ── Small components ───────────────────────────────────────────────────────

function Switch({ checked, onChange, label, disabled }: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    />
  )
}

// A destructive button that needs a second click within a few seconds.
function ConfirmButton({ label, confirmLabel, onConfirm, className = "btn btn-danger", ariaLabel }: {
  label: ReactNode
  confirmLabel: string
  onConfirm: () => void
  className?: string
  ariaLabel?: string
}) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <button
      type="button"
      className={armed ? "btn btn-danger" : className}
      aria-label={armed ? confirmLabel : ariaLabel}
      onClick={() => {
        if (armed) {
          setArmed(false)
          onConfirm()
        } else setArmed(true)
      }}>
      {armed ? confirmLabel : label}
    </button>
  )
}

// The saved sentence with the saved text in bold.
function Quote({ sentence: raw, text }: { sentence: string; text: string }) {
  const sentence = raw.replace(/^["“”'‘’]+|["“”'‘’]+$/g, "").trim()
  const i = sentence.toLowerCase().indexOf(text.toLowerCase())
  if (i < 0) return <>“{sentence}”</>
  return (
    <>
      “{sentence.slice(0, i)}
      <b>{sentence.slice(i, i + text.length)}</b>
      {sentence.slice(i + text.length)}”
    </>
  )
}

// ── Library ────────────────────────────────────────────────────────────────

type Sort = "newest" | "oldest" | "az"

// A language's own name where we know it ("العربية"), else its English name.
const nativeLabel = (id: string) => LANGUAGES.find((l) => l.id === id)?.native ?? languageLabel(id)

interface Sound {
  /** Which control is playing, e.g. "<entry id>:src". */
  playing: string | null
  /** How far it has played, 0 to 1. */
  progress: number
  toggle: (key: string, text: string, lang: string, audioUrl?: string) => void
}

// One sound at a time across the library. The offscreen player reports
// progress and when a request ends; the timeout covers it never answering.
function useSound(): Sound {
  const [now, setNow] = useState<{ key: string; req: string } | null>(null)
  const [progress, setProgress] = useState(0)
  const reqRef = useRef<string | null>(null)
  reqRef.current = now?.req ?? null
  useEffect(() => {
    const onMessage = (msg: AudioEndedMessage | AudioProgressMessage) => {
      if (msg?.id !== reqRef.current) return
      if (msg.type === "wl-audio-progress") setProgress(msg.progress)
      else if (msg.type === "wl-audio-ended") setNow(null)
    }
    chrome.runtime.onMessage.addListener(onMessage)
    return () => chrome.runtime.onMessage.removeListener(onMessage)
  }, [])
  useEffect(() => {
    if (!now) return
    const t = setTimeout(() => setNow(null), 120_000)
    return () => clearTimeout(t)
  }, [now])
  return {
    playing: now?.key ?? null,
    progress: now ? progress : 0,
    toggle: (key, text, lang, audioUrl) => {
      setProgress(0)
      if (now?.key === key) {
        playAudio("", lang) // an empty request stops whatever is playing
        setNow(null)
        return
      }
      const req = `${key}:${Date.now()}`
      setNow({ key, req })
      playAudio(text, lang, audioUrl, req)
    }
  }
}

const Bars = () => (
  <span className="bars" aria-hidden="true"><i /><i /><i /><i /></span>
)

// Fills from left to right while it plays; the play icon becomes stop.
function SoundPill({ lang, playing, progress, onClick, accent }: {
  lang: string
  playing: boolean
  progress: number
  onClick: () => void
  accent?: boolean
}) {
  return (
    <button
      type="button"
      className={`voice${accent ? " accent" : ""}${playing ? " playing" : ""}`}
      style={{ "--p": playing ? progress : 0 } as React.CSSProperties}
      aria-pressed={playing}
      aria-label={playing ? `Stop ${languageLabel(lang)}` : `Listen in ${languageLabel(lang)}`}
      onClick={onClick}>
      {playing ? (
        <Square size={10} fill="currentColor" strokeWidth={0} aria-hidden="true" />
      ) : (
        <Play size={11} fill="currentColor" strokeWidth={0} aria-hidden="true" />
      )}
      <span lang={lang} dir={isRtlLanguage(lang) ? "rtl" : undefined}>{nativeLabel(lang)}</span>
    </button>
  )
}

function Entry({ w, open, onToggle, onDelete, showLang, sound }: {
  w: SavedWord
  open: boolean
  onToggle: () => void
  onDelete: () => void
  showLang: boolean
  sound: Sound
}) {
  const [copied, setCopied] = useState(false)
  const kind = kindOf(w)
  const rtl = isRtlLanguage(w.targetLang)
  const host = hostOf(w.sourceUrl)
  const srcLang = w.sourceLang || "en"
  const srcKey = `${w.id}:src`
  const trKey = `${w.id}:tr`
  const srcPlaying = sound.playing === srcKey
  const playSrc = () => sound.toggle(srcKey, w.word, srcLang, w.audioUrl)
  // Phrases and passages stack English over the translation, each on one
  // full-width line while closed; single words keep word-left, translation-right.
  const stacked = kind !== "word"
  const saved = new Date(w.timestamp).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
  // Same details open or closed, so opening a row never moves its text.
  const details = [
    kind === "passage" ? plural(w.word.trim().split(/\s+/).length, "word") : w.phonetic,
    host,
    showLang ? languageLabel(w.targetLang) : null
  ].filter(Boolean)

  const speaker = (
    <button
      type="button"
      className={`word-spk${srcPlaying ? " playing" : ""}`}
      aria-pressed={srcPlaying}
      aria-label={srcPlaying ? "Stop" : `Listen to ${kind === "passage" ? "the passage" : w.word}`}
      onClick={(e) => {
        e.stopPropagation()
        playSrc()
      }}>
      {srcPlaying ? <Bars /> : <Volume2 size={14} aria-hidden="true" />}
    </button>
  )
  const meta = (
    <span className="entry-meta">
      {kind !== "word" && <span className="entry-kind">{KIND_LABEL[kind]}</span>}
      {kind !== "word" && details.length > 0 && " · "}
      {details.join(" · ")}
    </span>
  )

  return (
    <li className={`entry${open ? " open" : ""}${stacked ? " is-passage" : ""}`}>
      <div className="entry-head" role="button" tabIndex={0} aria-expanded={open} onClick={onToggle}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            onToggle()
          }
        }}>
        {stacked ? (
          <span className="entry-main">
            <span className="entry-line">
              <span className="entry-passage-src">{w.word}</span>
              {speaker}
            </span>
            <span className="entry-passage-tr" lang={w.targetLang} dir={rtl ? "rtl" : undefined}>
              {w.translation}
            </span>
            {meta}
          </span>
        ) : (
          <>
            <span className="entry-main">
              <span className="entry-line">
                <span className="entry-word">{w.word}</span>
                {speaker}
              </span>
              {meta}
            </span>
            <span className="entry-tr" lang={w.targetLang} dir={rtl ? "rtl" : undefined}>{w.translation}</span>
          </>
        )}
        <ChevronDown size={16} className="entry-chev" aria-hidden="true" />
      </div>

      {/* Always rendered so it can slide open; inert keeps it out of tab order when closed. */}
      <div className="entry-body" inert={!open}>
        <div>
          <div className="entry-inner">
            {w.definition && <p className="entry-def">{w.definition}</p>}
            {kind !== "passage" && w.sentence && w.sentence !== w.word && (
              <p className="entry-quote"><Quote sentence={w.sentence} text={w.word} /></p>
            )}
            <div className="entry-sound">
              <SoundPill lang={srcLang} playing={srcPlaying} progress={sound.progress} onClick={playSrc} />
              <SoundPill
                lang={w.targetLang}
                accent
                playing={sound.playing === trKey}
                progress={sound.progress}
                onClick={() => sound.toggle(trKey, w.translation, w.targetLang)}
              />
              <span className="spacer" />
              <span className="entry-when">Saved {saved}</span>
              {w.sourceUrl && (
                <a className="entry-source" href={w.sourceUrl} target="_blank" rel="noreferrer" title={w.pageTitle || w.sourceUrl}>
                  {host || "Open page"}
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              )}
              <button
                type="button"
                className="icon-btn"
                aria-label={copied ? "Copied" : `Copy ${languageLabel(w.targetLang)} translation`}
                title={copied ? "Copied" : "Copy translation"}
                onClick={async () => {
                  if (await copy(w.translation)) {
                    setCopied(true)
                    setTimeout(() => setCopied(false), 1500)
                  }
                }}>
                {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              </button>
              <ConfirmButton
                className="icon-btn entry-delete"
                label={<Trash2 size={15} aria-hidden="true" />}
                confirmLabel="Delete?"
                ariaLabel={`Delete ${w.word}`}
                onConfirm={onDelete}
              />
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}

function Library({ words, onDelete }: { words: SavedWord[]; onDelete: (id: string) => void }) {
  const [query, setQuery] = useState("")
  const [kind, setKind] = useState<Kind | "all">("all")
  const [lang, setLang] = useState("all")
  const [sort, setSort] = useState<Sort>("newest")
  const [openId, setOpenId] = useState<string | null>(null)
  const sound = useSound()
  const searchRef = useRef<HTMLInputElement>(null)

  // "/" jumps to search, like most web apps.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const langCounts = useMemo(() => {
    const counts = new Map<string, number>()
    words.forEach((w) => counts.set(w.targetLang, (counts.get(w.targetLang) || 0) + 1))
    return counts
  }, [words])
  const langs = useMemo(
    () => [...langCounts.entries()].sort((a, b) => b[1] - a[1]).map(([l]) => l),
    [langCounts]
  )

  const q = query.trim().toLowerCase()
  const matching = words.filter(
    (w) =>
      (lang === "all" || w.targetLang === lang) &&
      (!q ||
        w.word.toLowerCase().includes(q) ||
        w.translation.toLowerCase().includes(q) ||
        w.definition.toLowerCase().includes(q))
  )
  const counts = { all: matching.length, word: 0, phrase: 0, passage: 0 }
  matching.forEach((w) => counts[kindOf(w)]++)
  const visible = matching
    .filter((w) => kind === "all" || kindOf(w) === kind)
    .sort((a, b) =>
      sort === "az"
        ? a.word.localeCompare(b.word, undefined, { sensitivity: "base" })
        : (new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()) * (sort === "newest" ? 1 : -1)
    )

  // Group by day (date sorts) or by first letter (A–Z).
  const groups: { label: string; items: SavedWord[] }[] = []
  for (const w of visible) {
    const label = sort === "az" ? (w.word.trim()[0] || "#").toUpperCase() : dayLabel(w.timestamp)
    const last = groups[groups.length - 1]
    if (last?.label === label) last.items.push(w)
    else groups.push({ label, items: [w] })
  }

  const tabs: { id: Kind | "all"; label: string }[] = [
    { id: "all", label: "All" },
    { id: "word", label: "Words" },
    { id: "phrase", label: "Phrases" },
    { id: "passage", label: "Passages" }
  ]

  return (
    <div className="page">
      <div className="page-head lib-head">
        <div className="lib-title">
          <h1>Library</h1>
          {words.length > 0 && <span className="lib-count">{plural(words.length, "item")}</span>}
        </div>
        <label className="search lib-search">
          <Search size={15} aria-hidden="true" />
          <span className="sr-only">Search your library</span>
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("")
            }}
            placeholder="Search words and translations"
          />
          {!query && <span className="kbd" aria-hidden="true">/</span>}
        </label>
      </div>

      {words.length === 0 ? (
        <div className="empty">
          <p>Nothing saved yet</p>
          <p>Select a word on any page, then press Save. It shows up here.</p>
        </div>
      ) : (
        <>
          <div className="toolbar">
            <div className="tabs" role="group" aria-label="Show">
              {tabs.map((t) => (
                <button key={t.id} type="button" aria-pressed={kind === t.id} onClick={() => setKind(t.id)}>
                  {t.label} <span>{counts[t.id]}</span>
                </button>
              ))}
            </div>
            <span className="spacer" />
            {langs.length > 1 && (
              <Picker
                label="Language"
                value={lang}
                onChange={setLang}
                align="right"
                pinned={["all"]}
                showCountInTrigger
                options={[
                  { id: "all", label: "All languages", count: words.length },
                  ...langs.map((l) => ({ id: l, label: languageLabel(l), count: langCounts.get(l) ?? 0 }))
                ]}
              />
            )}
            <Picker
              label="Sort"
              value={sort}
              onChange={(v) => setSort(v as Sort)}
              align="right"
              options={[
                { id: "newest", label: "Newest first" },
                { id: "oldest", label: "Oldest first" },
                { id: "az", label: "A–Z" }
              ]}
            />
          </div>

          {visible.length === 0 ? (
            <div className="empty">
              <p>No matches</p>
              <p>{q ? `Nothing in your library matches “${query.trim()}”.` : "Nothing of this kind yet."}</p>
            </div>
          ) : (
            groups.map((g) => (
              <Fragment key={g.label}>
                <p className="day">{g.label} <span>{g.items.length}</span></p>
                <ul className="entries">
                  {g.items.map((w) => (
                    <Entry
                      key={w.id}
                      w={w}
                      open={openId === w.id}
                      showLang={langs.length > 1}
                      sound={sound}
                      onToggle={() => setOpenId((id) => (id === w.id ? null : w.id))}
                      onDelete={() => onDelete(w.id)}
                    />
                  ))}
                </ul>
              </Fragment>
            ))
          )}
        </>
      )}
    </div>
  )
}

// ── Settings ───────────────────────────────────────────────────────────────

const SITE_MODES: { value: SiteMode; label: string; help: string }[] = [
  { value: "all", label: "All sites", help: "wordlens runs on every site." },
  { value: "specific", label: "Only these sites", help: "wordlens runs only on the sites below." },
  { value: "except", label: "All except these", help: "wordlens runs everywhere except the sites below. Sites you switch off from a page land here." }
]

const THEMES: { value: UiTheme; label: string }[] = [
  { value: "system", label: "Match system" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" }
]

function SettingsPage({ words, onReplace }: { words: SavedWord[]; onReplace: (next: SavedWord[]) => void }) {
  const [settings, setSettings] = useState<SiteSettings | null>(null)
  const [input, setInput] = useState("")
  const [inputError, setInputError] = useState("")
  const [primary, setPrimary] = useState("ar")
  const [recent, setRecent] = useState<string[]>([])
  const [showHighlights, setShowHighlights] = useState<boolean | null>(null)
  const [selStyle, setSelStyle] = useState<SelectionStyle | null>(null)
  const [hlStyle, setHlStyle] = useState<HighlightStyle | null>(null)
  const [accentId, setAccentId] = useState<string | null>(null)
  const [uiTheme, setUiThemeState] = useState<UiTheme | null>(null)
  const [importNote, setImportNote] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    getSiteSettings().then(setSettings)
    getTargetLang().then(setPrimary)
    getRecentLangs().then(setRecent)
    getSelectionStyle().then(setSelStyle)
    getHighlightStyle().then(setHlStyle)
    getAccent().then((a) => setAccentId(a.id))
    getUiTheme().then(setUiThemeState)
    chrome.storage.local.get("highlightSavedWords").then((stored) =>
      setShowHighlights(stored.highlightSavedWords !== false)
    )
    // Changes made from the popup or a page while this tab is open.
    const onChange = (changes: { [key: string]: chrome.storage.StorageChange }, area: string) => {
      if (area !== "local") return
      if (changes.siteMode || changes.allowedSites || changes.excludedSites) getSiteSettings().then(setSettings)
      if (changes.recentLangs) setRecent((changes.recentLangs.newValue as string[]) || [])
      if (changes.selectionStyle || changes.openCardDirectly) getSelectionStyle().then(setSelStyle)
      if (changes.highlightStyle) getHighlightStyle().then(setHlStyle)
      if (changes.accent) getAccent().then((a) => setAccentId(a.id))
      if (changes.uiTheme) getUiTheme().then(setUiThemeState)
      if (changes.targetLang?.newValue) setPrimary(changes.targetLang.newValue as string)
    }
    chrome.storage.onChanged.addListener(onChange)
    return () => chrome.storage.onChanged.removeListener(onChange)
  }, [])

  const activeList: SiteList = settings?.mode === "except" ? "excludedSites" : "allowedSites"
  const sites = settings?.[activeList] || []
  const mode = SITE_MODES.find((m) => m.value === settings?.mode)

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    const host = normalizeSite(input)
    if (!host) return setInputError("Enter a valid site, like example.com.")
    if (sites.includes(host)) return setInputError(`${host} is already in this list.`)
    await addSite(activeList, host)
    setSettings(await getSiteSettings())
    setInput("")
    setInputError("")
  }

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = "" // allow re-importing the same file
    if (!file) return
    try {
      const incoming = parseImport(await file.text(), words)
      if (!incoming.length) return setImportNote("No words found in that file.")
      const merged = [...incoming, ...words]
      await setSavedWords(merged)
      onReplace(merged)
      setImportNote(`Imported ${plural(incoming.length, "item")}.`)
    } catch {
      setImportNote("Couldn't import that file. Expected a wordlens JSON export.")
    }
  }

  return (
    <div className="page">
      <div className="page-head"><h1>Settings</h1></div>

      <div className="groups">
        <section className="group" aria-labelledby="g-select">
          <h2 className="group-title" id="g-select">When you select text</h2>
          <div className="choices two" role="radiogroup" aria-labelledby="g-select">
            {SELECTION_STYLES.map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                className="choice"
                aria-checked={selStyle === o.id}
                disabled={selStyle === null}
                onClick={() => {
                  setSelStyle(o.id)
                  void setSelectionStyle(o.id)
                }}>
                <span className="preview" aria-hidden="true">
                  {o.id === "toolbar" ? (
                    <span className="mini-bar"><b>Translate</b><i /><i /><i /></span>
                  ) : o.id === "chip" ? (
                    <span className="mini-chip">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 8 6 6" /><path d="m4 14 6-6 2-3" /><path d="M2 5h12" /><path d="M7 2h1" /><path d="m22 22-5-10-5 10" /><path d="M14 18h6" /></svg>
                    </span>
                  ) : o.id === "peek" ? (
                    <span className="mini-peek"><b lang="ar">اندفع</b><i /></span>
                  ) : (
                    <span className="mini-card"><i /><i /></span>
                  )}
                </span>
                <span>
                  <span className="t">
                    {o.label}
                    {o.id === "toolbar" && <span className="tag">Default</span>}
                  </span>
                  <span className="d">{o.help}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="group" aria-labelledby="g-saved">
          <h2 className="group-title" id="g-saved">Saved words on pages</h2>
          <div className="setting">
            <div>
              <p className="lbl">Highlight saved words</p>
              <p className="help">Mark saved words in articles. Click one to see its card.</p>
            </div>
            <Switch
              label="Highlight saved words while reading"
              checked={showHighlights ?? false}
              disabled={showHighlights === null}
              onChange={(checked) => {
                setShowHighlights(checked)
                void chrome.storage.local.set({ highlightSavedWords: checked })
              }}
            />
          </div>
          <div className={`choices four${showHighlights === false ? " dim" : ""}`} role="radiogroup" aria-label="Highlight style">
            {HIGHLIGHT_STYLES.map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                className="choice hl-choice"
                aria-checked={hlStyle === o.id}
                disabled={hlStyle === null}
                onClick={() => {
                  setHlStyle(o.id)
                  void setHighlightStyle(o.id)
                  if (showHighlights === false) {
                    setShowHighlights(true)
                    void chrome.storage.local.set({ highlightSavedWords: true })
                  }
                }}>
                <span className={`hl-sample hl-${o.id}`}>lunged</span>
                <span className="t">{o.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="group" aria-labelledby="g-appearance">
          <h2 className="group-title" id="g-appearance">Appearance</h2>
          <div className="block">
            <div>
              <p className="lbl">Accent colour</p>
              <p className="help">Buttons, highlights, translations and switches, everywhere wordlens shows up.</p>
            </div>
            <div className="accent-row">
              <div className="swatches" role="radiogroup" aria-label="Accent colour">
                {ACCENTS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="radio"
                    className="swatch-dot"
                    aria-checked={accentId === a.id}
                    aria-label={a.label}
                    title={a.label}
                    disabled={accentId === null}
                    style={{ background: a.swatch, color: a.swatch }}
                    onClick={() => {
                      setAccentId(a.id)
                      void setAccent(a.id)
                    }}>
                    {accentId === a.id && (
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
                    )}
                  </button>
                ))}
              </div>
              <span className="accent-preview" aria-hidden="true"><i /><i><b /></i><em /></span>
            </div>
          </div>
          <div className="block">
            <div>
              <p className="lbl" style={{ fontWeight: 500 }}>Cards and popup theme</p>
              <p className="help sub" style={{ fontSize: 13, marginTop: 2 }}>
                The toolbar and cards on web pages, and the popup. The dashboard keeps its own switch in the sidebar.
              </p>
            </div>
            <div className="choices three" role="radiogroup" aria-label="Cards and popup theme">
              {THEMES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  className="choice"
                  aria-checked={uiTheme === t.value}
                  disabled={uiTheme === null}
                  onClick={() => {
                    setUiThemeState(t.value)
                    void setUiTheme(t.value)
                  }}>
                  <span className="swatch" aria-hidden="true">
                    {t.value !== "dark" && <span className="l"><i /><i /></span>}
                    {t.value !== "light" && <span className="k"><i /><i /></span>}
                  </span>
                  <span className="t">{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="group" aria-labelledby="g-translation">
          <h2 className="group-title" id="g-translation">Translation</h2>
          <div className="setting">
            <div>
              <p className="lbl">Translate into</p>
              <p className="help">New lookups use this. Switch per word from the card.</p>
            </div>
            <LanguagePicker
              label="Translate into"
              value={primary}
              size="lg"
              align="right"
              recent={recent}
              onChange={(lang) => {
                setPrimary(lang)
                setTargetLang(lang)
                pushRecentLang(lang).then(setRecent).catch(() => {})
              }}
            />
          </div>
          <div className="setting">
            <div>
              <p className="lbl">Recent languages</p>
              <p className="help">Shown first in the card's language menu.</p>
            </div>
            <div className="chips">
              {recent.length === 0 ? (
                <span className="sub" style={{ fontSize: 13 }}>None yet</span>
              ) : (
                <>
                  {recent.map((l) => <span key={l} className="chip">{languageLabel(l)}</span>)}
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ height: 28 }}
                    onClick={() => {
                      setRecent([])
                      void chrome.storage.local.set({ recentLangs: [] })
                    }}>
                    Clear
                  </button>
                </>
              )}
            </div>
          </div>
        </section>

        {settings && (
          <section className="group" aria-labelledby="g-sites">
            <h2 className="group-title" id="g-sites">Where wordlens runs</h2>
            <div className="block">
              <div className="seg" role="group" aria-label="Site access">
                {SITE_MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    aria-pressed={settings.mode === m.value}
                    onClick={async () => {
                      setSettings({ ...settings, mode: m.value })
                      setInput("")
                      setInputError("")
                      await setSiteMode(m.value)
                    }}>
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="sub" style={{ fontSize: 13 }}>{mode?.help}</p>
              {settings.mode !== "all" && (
                <>
                  <form className="add" onSubmit={handleAdd}>
                    <input
                      className="input"
                      value={input}
                      onChange={(e) => {
                        setInput(e.target.value)
                        setInputError("")
                      }}
                      placeholder="example.com or a page URL"
                      aria-label="Site to add"
                      aria-invalid={!!inputError}
                      aria-describedby={inputError ? "site-input-error" : undefined}
                      autoComplete="off"
                    />
                    <button className="btn btn-primary" type="submit">Add</button>
                  </form>
                  {inputError && <p id="site-input-error" className="error">{inputError}</p>}
                  {sites.length > 0 ? (
                    <ul className="sites">
                      {sites.map((host) => {
                        const n = words.filter((w) => hostOf(w.sourceUrl) === host).length
                        return (
                          <li key={host} className="site">
                            <span className="name">{host}</span>
                            {n > 0 && <span className="meta">{plural(n, "item")} saved</span>}
                            <button
                              type="button"
                              className="btn btn-ghost"
                              aria-label={`Remove ${host}`}
                              onClick={async () => {
                                await removeSite(activeList, host)
                                setSettings(await getSiteSettings())
                              }}>
                              Remove
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <p className="sub" style={{ fontSize: 13 }}>
                      {settings.mode === "specific"
                        ? "No sites yet. wordlens won't appear until you add one."
                        : "No exceptions yet."}
                    </p>
                  )}
                </>
              )}
            </div>
          </section>
        )}

        <section className="group" aria-labelledby="g-data">
          <h2 className="group-title" id="g-data">Your data</h2>
          <div className="setting">
            <div>
              <p className="lbl">{plural(words.length, "saved item")}</p>
              <p className="help">Stored only in this browser.</p>
            </div>
            <div className="chips">
              <input ref={fileRef} type="file" accept="application/json,.json" onChange={handleImport} hidden />
              <button type="button" className="btn" disabled={!words.length} onClick={() => exportWords(words)}>Export</button>
              <button type="button" className="btn" onClick={() => fileRef.current?.click()}>Import</button>
              {words.length > 0 && (
                <ConfirmButton
                  label="Clear all"
                  confirmLabel="Click again to clear"
                  onConfirm={async () => {
                    await setSavedWords([])
                    onReplace([])
                  }}
                />
              )}
            </div>
          </div>
          {importNote && <p className="note" role="status">{importNote}</p>}
        </section>
      </div>
    </div>
  )
}

// ── Shell ──────────────────────────────────────────────────────────────────

function Dashboard() {
  const [words, setWords] = useState<SavedWord[]>([])
  const [page, setPage] = useState<Page>(pageFromHash)
  const [dark, setDark] = useState(isDark)

  useEffect(() => {
    let active = true
    let version = 0
    const initial = ++version
    getSavedWords().then((saved) => {
      if (active && initial === version) setWords(saved)
    })
    const onChange = (changes: { [key: string]: chrome.storage.StorageChange }, area: string) => {
      if (area === "local" && changes.savedWords) {
        version++
        setWords((changes.savedWords.newValue as SavedWord[]) || [])
      }
    }
    chrome.storage.onChanged.addListener(onChange)
    return () => {
      active = false
      chrome.storage.onChanged.removeListener(onChange)
    }
  }, [])

  useEffect(() => {
    const onHash = () => {
      setPage(pageFromHash())
      window.scrollTo(0, 0)
    }
    window.addEventListener("hashchange", onHash)
    return () => window.removeEventListener("hashchange", onHash)
  }, [])

  useEffect(() => {
    document.title = `${page === "settings" ? "Settings" : "Library"} · wordlens`
  }, [page])

  const toggleTheme = () => {
    const next = dark ? "light" : "dark"
    localStorage.setItem("theme", next)
    document.documentElement.dataset.theme = next
    setDark(!dark)
  }

  const handleDelete = async (id: string) => {
    await removeSavedWord(id)
    setWords((w) => w.filter((x) => x.id !== id))
  }

  return (
    <div className="shell">
      <aside className="side">
        <a className="brand" href="#library">word<span>lens</span></a>
        <nav className="nav" aria-label="Main">
          <a href="#library" aria-current={page === "library" ? "page" : undefined}>
            Library {words.length > 0 && <span className="count">{words.length}</span>}
          </a>
          <a href="#settings" aria-current={page === "settings" ? "page" : undefined}>Settings</a>
        </nav>
        <div className="side-foot">
          <a className="support" href="https://ko-fi.com/devmohamedashraf" target="_blank" rel="noreferrer">
            <span className="support-icon"><Coffee size={17} aria-hidden="true" /></span>
            <span className="support-text">
              <b>Buy me a coffee</b>
              <span>on Ko-fi</span>
            </span>
          </a>
          <button type="button" className="btn btn-ghost" onClick={toggleTheme} aria-label={dark ? "Light mode" : "Dark mode"}>
            {dark ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
            <span className="btn-label">{dark ? "Light mode" : "Dark mode"}</span>
          </button>
        </div>
      </aside>
      <main className="main">
        <div className="panel">
          {page === "library" ? (
            <Library words={words} onDelete={handleDelete} />
          ) : (
            <SettingsPage words={words} onReplace={setWords} />
          )}
        </div>
      </main>
    </div>
  )
}

createRoot(document.getElementById("root")!).render(<Dashboard />)
