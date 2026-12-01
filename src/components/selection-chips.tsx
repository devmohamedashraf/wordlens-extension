import { Languages, Loader2, Maximize2 } from "lucide-react"
import { useEffect, useState } from "react"

import { getTargetLang, lookupWord } from "../lib/api"
import { isRtlLanguage } from "../lib/languages"

// The two lighter alternatives to the action toolbar (Settings → When you
// select text). Both open the full card on click.

const SURFACE =
  "wl-pop bg-white shadow-[0_0_0_1px_rgba(20,22,26,0.08),0_10px_24px_-8px_rgba(20,22,26,0.3)] dark:bg-[#17181b] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.1),0_10px_24px_-8px_rgba(0,0,0,0.6)]"
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--wl-accent)"

// Keep the page selection when clicking our button.
const keepSelection = (e: React.MouseEvent) => {
  e.stopPropagation()
  e.preventDefault()
}

export function BrandChip({ onTranslate }: { onTranslate: () => void }) {
  return (
    <button
      type="button"
      aria-label="Translate selection"
      title="Translate"
      onMouseDown={keepSelection}
      onClick={onTranslate}
      className={`grid h-[34px] w-[34px] place-items-center rounded-[11px] text-(--wl-accent) transition-transform duration-150 ease-out hover:scale-105 active:scale-95 dark:text-(--wl-accent-ink) ${SURFACE} ${FOCUS}`}>
      <Languages size={17} aria-hidden="true" />
    </button>
  )
}

export function PeekPill({ text, onTranslate }: { text: string; onTranslate: () => void }) {
  const [state, setState] = useState<{ status: "loading" | "ready" | "error"; translation?: string; lang?: string }>({
    status: "loading"
  })

  useEffect(() => {
    let cancelled = false
    getTargetLang()
      .then((lang) => lookupWord(text, lang).then((data) => ({ lang, data })))
      .then(({ lang, data }) => {
        if (!cancelled) setState({ status: "ready", translation: data.translation, lang })
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" })
      })
    return () => {
      cancelled = true
    }
  }, [text])

  const rtl = state.lang ? isRtlLanguage(state.lang) : false

  return (
    <button
      type="button"
      aria-label={state.translation ? `Translation: ${state.translation}. Open the full card` : "Open translation card"}
      onMouseDown={keepSelection}
      onClick={onTranslate}
      className={`flex h-9 max-w-[280px] items-center gap-2 rounded-full pr-1.5 pl-3 font-[Inter,system-ui,sans-serif] ${SURFACE} ${FOCUS}`}>
      {state.status === "loading" ? (
        <Loader2 size={15} className="animate-spin text-[#5d6270] dark:text-[#a3a5ac]" aria-hidden="true" />
      ) : state.status === "error" ? (
        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[#14161a] dark:text-[#ececee]">
          <Languages size={14} aria-hidden="true" />
          Translate
        </span>
      ) : (
        <span
          dir={rtl ? "rtl" : undefined}
          lang={state.lang}
          className="min-w-0 truncate text-[15px] font-bold text-(--wl-accent-ink)">
          {state.translation}
        </span>
      )}
      <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-(--wl-accent-pill) text-(--wl-accent-ink)">
        <Maximize2 size={13} strokeWidth={2.2} aria-hidden="true" />
      </span>
    </button>
  )
}
