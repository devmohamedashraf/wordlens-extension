import { Bookmark, Check, Languages, Loader2, MoreHorizontal, Settings, Volume2 } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"

import { getTargetLang, lookupWord, playAudio } from "../lib/api"
import { openDashboard } from "../lib/dashboard-link"
import { getSelectionStyle, setSelectionStyle } from "../lib/prefs"
import { normalizeSite, setSiteEnabled } from "../lib/sites"
import { getSavedWords, saveWord } from "../lib/store"
import type { SelectionKind } from "../content/selection"

// The small toolbar that appears next to a selection: Translate opens the
// card; Save and Listen work without it; ⋯ holds the per-site switch.

interface Props {
  text: string
  sentence: string
  kind: SelectionKind
  onTranslate: () => void
  onClose: () => void
}

function MenuSwitch({ label, detail, checked, onChange }: {
  label: string
  detail: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-10 w-full items-center gap-2.5 rounded-[10px] px-2.5 py-1 text-left hover:bg-[#f1f2f5] dark:hover:bg-[#26282d]">
      <span className="flex min-w-0 flex-col leading-[1.3]">
        <span className="text-[13px] font-medium text-[#14161a] dark:text-[#ececee]">{label}</span>
        <span className="truncate text-xs text-[#5d6270] dark:text-[#a3a5ac]">{detail}</span>
      </span>
      <span
        aria-hidden="true"
        className={`relative ml-auto h-5 w-[34px] shrink-0 rounded-full transition-colors ${
          checked ? "bg-(--wl-accent) dark:bg-(--wl-accent)" : "bg-[#d5d7dd] dark:bg-[#3a3b41]"
        }`}>
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-[left] duration-150 ${
            checked ? "left-4" : "left-0.5"
          }`}
        />
      </span>
    </button>
  )
}

function ToolButton({ label, onClick, children, pressed }: {
  label: string
  onClick: () => void
  children: ReactNode
  pressed?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-expanded={pressed}
      onClick={onClick}
      className={`grid h-8 w-8 place-items-center rounded-[9px] transition-colors focus-visible:outline-2 focus-visible:outline-(--wl-accent) ${
        pressed
          ? "bg-[#f1f2f5] text-[#14161a] dark:bg-[#26282d] dark:text-[#ececee]"
          : "text-[#3c404a] hover:bg-[#f1f2f5] dark:text-[#d6d7dc] dark:hover:bg-[#26282d]"
      }`}>
      {children}
    </button>
  )
}

export function SelectionPill({ text, sentence, kind, onTranslate, onClose }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [direct, setDirect] = useState(false)
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "failed">("idle")
  const rootRef = useRef<HTMLDivElement>(null)
  const host = normalizeSite(location.hostname) || location.hostname

  useEffect(() => {
    getSelectionStyle().then((style) => setDirect(style === "direct"))
  }, [])

  // Already saved in the current language? Show the check straight away.
  useEffect(() => {
    let active = true
    Promise.all([getSavedWords(), getTargetLang()]).then(([words, lang]) => {
      if (
        active &&
        words.some((w) => w.targetLang === lang && w.word.toLocaleLowerCase() === text.trim().toLocaleLowerCase())
      )
        setSave("saved")
    })
    return () => {
      active = false
    }
  }, [text])

  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && e.composedPath().includes(rootRef.current)) return
      setMenuOpen(false)
    }
    document.addEventListener("mousedown", onDown, true)
    return () => document.removeEventListener("mousedown", onDown, true)
  }, [menuOpen])

  const quickSave = async () => {
    if (save === "saving" || save === "saved") return
    setSave("saving")
    try {
      const lang = await getTargetLang()
      const data = await lookupWord(text, lang)
      await saveWord(data, lang, sentence, kind)
      setSave("saved")
    } catch {
      setSave("failed")
      setTimeout(() => setSave("idle"), 2000)
    }
  }

  const pageLang = (document.documentElement.lang || "en").split("-")[0]

  return (
    <div
      ref={rootRef}
      className="relative font-[Inter,system-ui,sans-serif]"
      onMouseDown={(e) => {
        e.stopPropagation()
        e.preventDefault() // keep the page selection
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return
        if (menuOpen) setMenuOpen(false)
        else onClose()
      }}>
      <div
        role="toolbar"
        aria-label="wordlens"
        className="wl-pop flex w-fit items-center gap-0.5 rounded-xl bg-white p-[3px] shadow-[0_0_0_1px_rgba(20,22,26,0.08),0_10px_24px_-8px_rgba(20,22,26,0.3)] dark:bg-[#17181b] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.1),0_10px_24px_-8px_rgba(0,0,0,0.6)]">
        <button
          type="button"
          onClick={onTranslate}
          className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[9px] bg-(--wl-accent) px-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-(--wl-accent-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--wl-accent) dark:bg-(--wl-accent) dark:text-[#0e0f11] dark:hover:bg-(--wl-accent-hover)">
          <Languages size={14} aria-hidden="true" />
          Translate
        </button>
        <ToolButton
          label={save === "saved" ? "Saved" : save === "failed" ? "Couldn't save" : `Save ${kind}`}
          onClick={quickSave}>
          {save === "saving" ? (
            <Loader2 size={15} className="animate-spin" aria-hidden="true" />
          ) : save === "saved" ? (
            <Check size={15} strokeWidth={2.4} className="text-[#1d7a4a] dark:text-[#6fd39b]" aria-hidden="true" />
          ) : (
            <Bookmark size={15} className={save === "failed" ? "text-[#c4321f]" : ""} aria-hidden="true" />
          )}
        </ToolButton>
        <ToolButton label="Listen" onClick={() => playAudio(text, pageLang)}>
          <Volume2 size={15} aria-hidden="true" />
        </ToolButton>
        <ToolButton label="More options" pressed={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
          <MoreHorizontal size={16} aria-hidden="true" />
        </ToolButton>
      </div>

      {menuOpen && (
        <div
          role="menu"
          aria-label="wordlens options"
          className="wl-pop absolute top-full right-0 mt-1.5 flex w-[252px] flex-col gap-0.5 rounded-[14px] bg-white p-1.5 shadow-[0_0_0_1px_rgba(20,22,26,0.08),0_10px_24px_-8px_rgba(20,22,26,0.3)] dark:bg-[#17181b] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.1),0_10px_24px_-8px_rgba(0,0,0,0.6)]">
          <MenuSwitch
            label="On for this site"
            detail={host}
            checked
            onChange={() => {
              // Turning it off unmounts wordlens on this page (see syncSiteAccess).
              void setSiteEnabled(host, false)
            }}
          />
          <MenuSwitch
            label="Open card right away"
            detail="Skip this toolbar"
            checked={direct}
            onChange={(next) => {
              setDirect(next)
              void setSelectionStyle(next ? "direct" : "toolbar")
            }}
          />
          <div className="h-1" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              openDashboard("settings")
              onClose()
            }}
            className="flex h-10 items-center gap-2.5 rounded-[10px] px-2.5 text-[13px] text-[#5d6270] hover:bg-[#f1f2f5] hover:text-[#14161a] dark:text-[#a3a5ac] dark:hover:bg-[#26282d] dark:hover:text-[#ececee]">
            <Settings size={15} aria-hidden="true" />
            wordlens settings
          </button>
        </div>
      )}
    </div>
  )
}
