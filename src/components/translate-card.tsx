import { Bookmark, Check, Copy, Volume2, X } from "lucide-react"
import { useEffect, useState } from "react"

import { LookupError, getTargetLang, lookupWord, playAudio, setTargetLang, type WordData } from "../lib/api"
import { openDashboard } from "../lib/dashboard-link"
import { isRtlLanguage, languageLabel, textDir } from "../lib/languages"
import { getRecentLangs, pushRecentLang } from "../lib/prefs"
import { getSavedWords, removeSavedWord, saveWord, type SavedWord } from "../lib/store"
import type { SelectionKind } from "../content/selection"
import { Context, IconButton, copyText } from "./card-parts"
import { LanguagePicker } from "./picker"
import { ScrollPane } from "./scroll-pane"

// One card for words, phrases and passages ("labelled panes"): the original
// in a grey pane, the translation in a violet pane, details, then actions.

interface Props {
  text: string
  sentence: string
  kind: SelectionKind
  onClose: () => void
}

const SAVE_LABEL: Record<SelectionKind, string> = {
  word: "Save word",
  phrase: "Save phrase",
  passage: "Save passage"
}
const LONG_PASSAGE = 180 // characters before the original collapses to 3 lines

const Bar = ({ className }: { className: string }) => (
  <span className={`block animate-pulse rounded-full ${className}`} aria-hidden="true" />
)

export function TranslateCard({ text, sentence, kind, onClose }: Props) {
  const [lang, setLang] = useState<string | null>(null)
  const [recent, setRecent] = useState<string[]>([])
  const [data, setData] = useState<WordData | null>(null)
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)
  const [showAll, setShowAll] = useState(false)
  const [copied, setCopied] = useState(false)
  const [savedEntries, setSavedEntries] = useState<SavedWord[]>([])
  const [justSavedId, setJustSavedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState("")

  useEffect(() => {
    getTargetLang().then(setLang)
    getRecentLangs().then(setRecent)
  }, [])

  // Keep "already saved" in sync with storage (other tabs, the dashboard).
  useEffect(() => {
    let active = true
    const refresh = async () => {
      const words = await getSavedWords()
      if (active)
        setSavedEntries(words.filter((w) => w.word.toLocaleLowerCase() === text.trim().toLocaleLowerCase()))
    }
    void refresh()
    const onChange = (changes: { [key: string]: chrome.storage.StorageChange }, area: string) => {
      if (area === "local" && changes.savedWords) void refresh()
    }
    chrome.storage.onChanged.addListener(onChange)
    return () => {
      active = false
      chrome.storage.onChanged.removeListener(onChange)
    }
  }, [text])

  // Look up on open, on language change and on "Try again". While switching
  // language the old result stays on screen; only the translation reloads.
  useEffect(() => {
    if (!lang) return
    let cancelled = false
    setStatus("loading")
    setError("")
    setCopied(false)
    lookupWord(text, lang)
      .then((result) => {
        if (cancelled) return
        setData(result)
        setStatus("ready")
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof LookupError ? err.message : "Couldn't translate this. Try again.")
        setStatus("error")
      })
    return () => {
      cancelled = true
    }
  }, [text, lang, attempt])

  const pickLang = (next: string) => {
    setActionError("")
    setJustSavedId(null)
    if (next === lang) return
    setLang(next)
    setTargetLang(next)
    pushRecentLang(next).then(setRecent).catch(() => {})
  }

  const savedEntry = lang ? savedEntries.find((e) => e.targetLang === lang) : undefined
  const ready = status === "ready" && !!data
  const sourceLang = data?.detectedSource || ""
  const rtl = !!lang && isRtlLanguage(lang)

  const handleSave = async () => {
    if (!data || !lang || busy) return
    setBusy(true)
    setActionError("")
    try {
      const entry = await saveWord(data, lang, sentence, kind)
      if (entry) {
        setJustSavedId(entry.id)
        setSavedEntries((list) => [...list, entry])
      }
    } catch {
      setActionError("Couldn't save. Try again.")
    } finally {
      setBusy(false)
    }
  }

  const handleRemove = async () => {
    if (!savedEntry || busy) return
    setBusy(true)
    setActionError("")
    try {
      await removeSavedWord(savedEntry.id)
      setSavedEntries((list) => list.filter((e) => e.id !== savedEntry.id))
      setJustSavedId(null)
    } catch {
      setActionError("Couldn't remove. Try again.")
    } finally {
      setBusy(false)
    }
  }

  const handleCopy = async () => {
    if (!data) return
    try {
      await copyText(data.translation)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setActionError("Couldn't copy. Select the text instead.")
    }
  }

  const isLongPassage = kind === "passage" && text.length > LONG_PASSAGE

  return (
    <div
      role="dialog"
      aria-label={`Translation of ${kind === "word" ? text : `selected ${kind}`}`}
      onMouseDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose()
      }}
      className="wl-pop flex w-[340px] max-w-[calc(100vw-24px)] flex-col gap-1 rounded-[18px] bg-white p-1.5 font-[Inter,system-ui,sans-serif] text-[#14161a] shadow-[0_0_0_1px_rgba(20,22,26,0.07),0_16px_36px_-16px_rgba(20,22,26,0.25)] dark:bg-[#17181b] dark:text-[#ececee] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_16px_36px_-16px_rgba(0,0,0,0.6)]">
      {/* Original */}
      <div className="rounded-xl bg-[#f5f6f8] pt-2 pr-2 pb-3.5 pl-3.5 dark:bg-[#222327]">
        <div className="flex h-[30px] items-center gap-0.5">
          <span className="text-xs font-medium text-[#5d6270] dark:text-[#a3a5ac]">
            {sourceLang ? languageLabel(sourceLang) : "Original"}
          </span>
          <span className="ml-auto" />
          <IconButton
            label={kind === "word" ? "Play pronunciation" : "Play original"}
            onClick={() => playAudio(text, sourceLang || "en", data?.audioUrl)}>
            <Volume2 size={15} aria-hidden="true" />
          </IconButton>
          <IconButton label="Close" onClick={onClose}>
            <X size={15} aria-hidden="true" />
          </IconButton>
        </div>

        {kind === "passage" ? (
          <>
            {isLongPassage && !showAll ? (
              <p dir={textDir(text)} className="mt-1 line-clamp-3 text-[13px] leading-relaxed break-words text-[#3c404a] dark:text-[#d6d7dc]">{text}</p>
            ) : (
              <div className="mt-1">
                <ScrollPane dir={textDir(text)} className="max-h-40 text-[13px] leading-relaxed break-words text-[#3c404a] dark:text-[#d6d7dc]">
                  {text}
                </ScrollPane>
              </div>
            )}
            {isLongPassage && (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="mt-1 text-xs font-semibold text-(--wl-accent) hover:underline dark:text-(--wl-accent-ink)">
                {showAll ? "Show less" : "Show all"}
              </button>
            )}
          </>
        ) : (
          <>
            <p dir={textDir(text)} className={`mt-0.5 font-semibold tracking-[-0.015em] break-words ${kind === "word" ? "text-[22px]" : "text-xl"}`}>
              {text}
            </p>
            {kind === "word" &&
              (data?.phonetic ? (
                <p className="text-[13px] text-[#5d6270] dark:text-[#a3a5ac]">{data.phonetic}</p>
              ) : !data && status === "loading" ? (
                <Bar className="mt-2 h-2.5 w-[70px] bg-[#e4e6ea] dark:bg-[#2d2e33]" />
              ) : null)}
          </>
        )}
      </div>

      {/* Translation */}
      <div
        className={`rounded-xl pt-2 pr-2 pb-3.5 pl-3.5 ${
          status === "error" ? "bg-[#fdf3f1] dark:bg-[#3a2220]" : "bg-(--wl-accent-soft) dark:bg-(--wl-accent-soft)"
        }`}>
        <div className="relative flex h-[30px] items-center gap-0.5">
          <span className="-ml-1.5">
            <LanguagePicker
              label="Translate into"
              value={lang ?? ""}
              disabled={!lang}
              triggerLabel={lang ? undefined : "…"}
              tone={status === "error" ? "danger" : "default"}
              recent={recent}
              onChange={pickLang}
            />
          </span>
          {ready && (
            <>
              <span className="ml-auto" />
              <IconButton tone="violet" label="Play translation" onClick={() => playAudio(data.translation, lang!)}>
                <Volume2 size={15} aria-hidden="true" />
              </IconButton>
              <IconButton tone="violet" label={copied ? "Copied" : "Copy translation"} onClick={handleCopy}>
                {copied ? <Check size={15} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              </IconButton>
            </>
          )}
        </div>

        {status === "loading" ? (
          <div className={`flex flex-col gap-2 pt-2.5 ${rtl ? "items-end pr-1.5" : ""}`}>
            <Bar className={`h-[18px] bg-(--wl-accent-skel) dark:bg-(--wl-accent-pill) ${kind === "passage" ? "w-full" : "w-[38%]"}`} />
            {kind === "passage" && <Bar className="h-[14px] w-3/4 bg-(--wl-accent-skel) dark:bg-(--wl-accent-pill)" />}
          </div>
        ) : status === "error" ? (
          <div role="alert" className="pt-1.5">
            <p className="text-[13px] font-semibold text-[#8a2a1b] dark:text-[#ffb4a6]">Couldn't translate this</p>
            <p className="mt-0.5 text-[13px] leading-normal text-[#6b3b33] dark:text-[#e8c2bb]">{error}</p>
          </div>
        ) : data && kind === "passage" ? (
          <div className={`mt-1 ${rtl ? "mr-1.5" : ""}`}>
            <ScrollPane
              dir={rtl ? "rtl" : undefined}
              lang={lang!}
              className="max-h-60 text-[15px] leading-[1.8] break-words text-(--wl-accent-deep) dark:text-(--wl-accent-deep)">
              {data.translation}
            </ScrollPane>
          </div>
        ) : data ? (
          <p
            dir={rtl ? "rtl" : undefined}
            lang={lang!}
            className={`mt-1 break-words font-bold text-(--wl-accent-ink) dark:text-(--wl-accent-ink) ${rtl ? "mr-1.5" : ""} ${
              kind === "word" ? "text-2xl" : "text-xl"
            }`}>
            {data.translation}
          </p>
        ) : null}
      </div>

      {/* Details: meanings and context (words and phrases) */}
      {kind !== "passage" && (
        status === "loading" && !data ? (
          <div className="flex flex-col gap-2 px-2.5 pt-3 pb-1">
            <Bar className="h-2.5 w-[88%] bg-[#eceef1] dark:bg-[#26282d]" />
            <Bar className="h-2.5 w-[64%] bg-[#eceef1] dark:bg-[#26282d]" />
          </div>
        ) : data && (data.definitions.length > 0 || (sentence && sentence !== text)) ? (
          <div className="flex flex-col gap-2 px-2.5 pt-2.5 pb-1">
            {data.definitions.map((d, i) => (
              <p key={i} className="text-[13px] leading-[1.55] text-[#2a2d35] dark:text-[#d6d7dc]">
                {d.partOfSpeech && (
                  <span className="mr-1.5 text-xs font-semibold text-[#5d6270] dark:text-[#a3a5ac]">{d.partOfSpeech}</span>
                )}
                {d.definition}
              </p>
            ))}
            {sentence && sentence !== text && (
              <p dir={textDir(text)} className="line-clamp-3 text-[13px] leading-[1.55] text-[#5d6270] dark:text-[#a3a5ac]">
                <Context sentence={sentence} text={text} />
              </p>
            )}
          </div>
        ) : null
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 px-0.5 pt-1.5 pb-0.5">
        <button
          type="button"
          onClick={() => openDashboard("words")}
          className="h-9 rounded-[10px] px-3 text-[13px] font-medium text-[#5d6270] transition-colors hover:bg-[#f1f2f5] hover:text-[#14161a] dark:text-[#a3a5ac] dark:hover:bg-[#26282d] dark:hover:text-[#ececee]">
          Saved words
        </button>
        <span className="ml-auto" />
        {status === "error" ? (
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="h-9 rounded-[10px] bg-[#14161a] px-3.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-85 dark:bg-[#ececee] dark:text-[#17181b]">
            Try again
          </button>
        ) : savedEntry ? (
          <>
            <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#1d7a4a] dark:text-[#6fd39b]" role="status">
              <Check size={15} strokeWidth={2.4} aria-hidden="true" />
              Saved
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={handleRemove}
              className="h-9 rounded-[10px] bg-[#f1f2f5] px-3 text-[13px] font-medium text-[#3c404a] transition-colors hover:bg-[#e6e7eb] disabled:opacity-50 dark:bg-[#26282d] dark:text-[#d6d7dc] dark:hover:bg-[#2d2e33]">
              {savedEntry.id === justSavedId ? "Undo" : "Remove"}
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={!ready || busy}
            onClick={handleSave}
            className="flex h-9 items-center gap-1.5 rounded-[10px] bg-(--wl-accent) px-3.5 text-[13px] font-semibold text-white transition-[background-color,opacity] hover:bg-(--wl-accent-hover) disabled:opacity-45 dark:bg-(--wl-accent) dark:text-[#0e0f11] dark:hover:bg-(--wl-accent-hover)">
            <Bookmark size={14} aria-hidden="true" />
            {SAVE_LABEL[kind]}
          </button>
        )}
      </div>
      {actionError && (
        <p role="alert" className="px-3 pb-1 text-xs text-[#c4321f] dark:text-[#ff8a78]">
          {actionError}
        </p>
      )}
    </div>
  )
}
