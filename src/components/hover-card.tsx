import { Check, Copy, Trash2, Volume2, X } from "lucide-react"
import { useState } from "react"

import { playAudio } from "../lib/api"
import { openDashboard } from "../lib/dashboard-link"
import { isRtlLanguage, languageLabel, textDir } from "../lib/languages"
import type { SavedWord } from "../lib/store"
import { Context, IconButton, copyText } from "./card-parts"
import { ScrollPane } from "./scroll-pane"

// Card for a highlighted saved word, in the same labelled-pane layout as the
// translation card: original pane, one translation pane per saved language.

interface HoverCardProps {
  entries: SavedWord[] // same word, possibly saved into several languages
  onClose: () => void
  onRemove: (id: string) => Promise<void>
}

export function HoverCard({ entries, onClose, onRemove }: HoverCardProps) {
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [removeError, setRemoveError] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  if (entries.length === 0) return null
  const first = entries[0]
  const phonetic = entries.find((e) => e.phonetic)?.phonetic
  const audioUrl = entries.find((e) => e.audioUrl)?.audioUrl || ""
  const definition = entries.find((e) => e.definition)?.definition
  // Older entries have no kind: anything with a space is at least a phrase.
  const kind = first.kind ?? (/\s/.test(first.word.trim()) ? "phrase" : "word")
  // A passage is its own context.
  const sentence = kind === "passage" ? undefined : entries.find((e) => e.sentence && e.sentence !== e.word)?.sentence

  const remove = async (id: string) => {
    setRemoveError(false)
    setRemovingId(id)
    try {
      await onRemove(id)
    } catch {
      setRemoveError(true)
    } finally {
      setRemovingId(null)
    }
  }

  const copy = async (entry: SavedWord) => {
    try {
      await copyText(entry.translation)
      setCopiedId(entry.id)
      setTimeout(() => setCopiedId(null), 1500)
    } catch {
      // Copy is a convenience; the text is selectable anyway.
    }
  }

  return (
    <div
      role="dialog"
      aria-label={`Saved word: ${first.word}`}
      onMouseDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose()
      }}
      className="wl-pop flex w-[320px] max-w-[calc(100vw-24px)] flex-col gap-1 rounded-[18px] bg-white p-1.5 font-[Inter,system-ui,sans-serif] text-[#14161a] shadow-[0_0_0_1px_rgba(20,22,26,0.07),0_16px_36px_-16px_rgba(20,22,26,0.25)] dark:bg-[#17181b] dark:text-[#ececee] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_16px_36px_-16px_rgba(0,0,0,0.6)]">
      {/* Original */}
      <div className="rounded-xl bg-[#f5f6f8] pt-2 pr-2 pb-3.5 pl-3.5 dark:bg-[#222327]">
        <div className="flex h-[30px] items-center gap-0.5">
          <span className="flex items-center gap-1.5 text-xs font-medium text-[#5d6270] dark:text-[#a3a5ac]">
            <Check size={13} strokeWidth={2.6} className="text-[#1d7a4a] dark:text-[#6fd39b]" aria-hidden="true" />
            Saved{first.sourceLang ? ` · ${languageLabel(first.sourceLang)}` : ""}
          </span>
          <span className="ml-auto" />
          <IconButton label="Play pronunciation" onClick={() => playAudio(first.word, first.sourceLang || "en", audioUrl)}>
            <Volume2 size={15} aria-hidden="true" />
          </IconButton>
          <IconButton label="Close" onClick={onClose}>
            <X size={15} aria-hidden="true" />
          </IconButton>
        </div>
        {kind === "passage" ? (
          <div className="mt-0.5">
            <ScrollPane dir={textDir(first.word)} className="max-h-32 text-[13px] leading-relaxed break-words text-[#3c404a] dark:text-[#d6d7dc]">
              {first.word}
            </ScrollPane>
          </div>
        ) : (
          <p
            dir={textDir(first.word)}
            className={`mt-0.5 break-words font-semibold tracking-[-0.015em] ${
              kind === "phrase" ? "text-xl" : "text-[22px]"
            }`}>
            {first.word}
          </p>
        )}
        {phonetic && <p className="text-[13px] text-[#5d6270] dark:text-[#a3a5ac]">{phonetic}</p>}
      </div>

      {/* One translation pane per saved language */}
      {entries.map((e) => {
        const rtl = isRtlLanguage(e.targetLang)
        return (
          <div key={e.id} className="rounded-xl bg-(--wl-accent-soft) pt-2 pr-2 pb-3.5 pl-3.5 dark:bg-(--wl-accent-soft)">
            <div className="flex h-[30px] items-center gap-0.5">
              <span className="-ml-1.5 flex h-7 items-center rounded-full bg-(--wl-accent-pill) px-2.5 text-xs font-semibold text-(--wl-accent-ink) dark:bg-(--wl-accent-pill) dark:text-(--wl-accent-pill-ink)">
                {languageLabel(e.targetLang)}
              </span>
              <span className="ml-auto" />
              <IconButton tone="violet" label={`Play ${languageLabel(e.targetLang)} translation`} onClick={() => playAudio(e.translation, e.targetLang)}>
                <Volume2 size={15} aria-hidden="true" />
              </IconButton>
              <IconButton tone="violet" label={copiedId === e.id ? "Copied" : "Copy translation"} onClick={() => copy(e)}>
                {copiedId === e.id ? <Check size={15} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              </IconButton>
              {entries.length > 1 && (
                <IconButton
                  tone="violet"
                  label={`Remove ${languageLabel(e.targetLang)}`}
                  disabled={removingId !== null}
                  onClick={() => remove(e.id)}>
                  <Trash2 size={14} aria-hidden="true" />
                </IconButton>
              )}
            </div>
            {kind === "passage" ? (
              <div className={`mt-1 ${rtl ? "mr-1.5" : ""}`}>
                <ScrollPane
                  dir={rtl ? "rtl" : undefined}
                  lang={e.targetLang}
                  className="max-h-48 text-[15px] leading-[1.8] break-words text-(--wl-accent-deep)">
                  {e.translation}
                </ScrollPane>
              </div>
            ) : (
              <p
                dir={rtl ? "rtl" : undefined}
                lang={e.targetLang}
                className={`mt-1 break-words font-bold text-(--wl-accent-ink) ${rtl ? "mr-1.5" : ""} ${
                  kind === "phrase" ? "text-xl" : "text-2xl"
                }`}>
                {e.translation}
              </p>
            )}
          </div>
        )
      })}

      {(definition || sentence) && (
        <div className="flex flex-col gap-2 px-2.5 pt-2.5 pb-1">
          {definition && <p className="text-[13px] leading-[1.55] text-[#2a2d35] dark:text-[#d6d7dc]">{definition}</p>}
          {sentence && (
            <p dir={textDir(first.word)} className="line-clamp-3 text-[13px] leading-[1.55] text-[#5d6270] dark:text-[#a3a5ac]">
              <Context sentence={sentence} text={first.word} />
            </p>
          )}
        </div>
      )}

      <div className="flex items-center gap-2 px-0.5 pt-1.5 pb-0.5">
        <button
          type="button"
          onClick={() => openDashboard("words")}
          className="h-9 rounded-[10px] px-3 text-[13px] font-medium text-[#5d6270] transition-colors hover:bg-[#f1f2f5] hover:text-[#14161a] dark:text-[#a3a5ac] dark:hover:bg-[#26282d] dark:hover:text-[#ececee]">
          Saved words
        </button>
        {entries.length === 1 && (
          <button
            type="button"
            disabled={removingId !== null}
            onClick={() => remove(first.id)}
            className="ml-auto h-9 rounded-[10px] bg-[#f1f2f5] px-3 text-[13px] font-medium text-[#3c404a] transition-colors hover:bg-[#fdf3f1] hover:text-[#8a2a1b] disabled:opacity-50 dark:bg-[#26282d] dark:text-[#d6d7dc] dark:hover:bg-[#3a2220] dark:hover:text-[#ffb4a6]">
            {removingId ? "Removing…" : "Remove"}
          </button>
        )}
      </div>
      {removeError && (
        <p role="alert" className="px-3 pb-1 text-xs text-[#c4321f] dark:text-[#ff8a78]">
          Couldn't remove this word. Try again.
        </p>
      )}
    </div>
  )
}
