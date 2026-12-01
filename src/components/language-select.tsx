import { Check, ChevronDown, Search } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"

import { LANGUAGES } from "../lib/languages"

interface Option {
  id: string
  label: string
  native?: string
}

interface Props {
  value: string
  onChange: (lang: string) => void
  options?: Option[]
  searchable?: boolean
  /** Overrides the trigger button styling (defaults to a compact gray chip). */
  buttonClassName?: string
  /** Menu alignment relative to the trigger. */
  align?: "left" | "right"
  /** What the trigger shows: the native name (default) or English label. */
  display?: "native" | "label"
  /** Width + rounding of the dropdown menu (default a fixed 15rem chip menu). */
  menuClassName?: string
}

const CHIP =
  "flex shrink-0 items-center gap-1 rounded-lg bg-gray-100 px-2.5 py-1.5 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-200"

// Custom dropdown — the native <select> renders an ugly OS menu inside the
// shadow-DOM card, and we want the same styled control in the dashboard.
export function LanguageSelect({
  value,
  onChange,
  options = LANGUAGES,
  searchable = false,
  buttonClassName = CHIP,
  align = "left",
  display = "native",
  menuClassName = "w-60 rounded-lg"
}: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const current = options.find((l) => l.id === value)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      // composedPath sees through the shadow boundary (e.target is retargeted).
      const path = e.composedPath()
      // Keep open only for clicks on the trigger (its onClick toggles) or inside
      // the menu itself (searching/scrolling). Anything else — including the
      // wrapper's own empty area — closes.
      if (triggerRef.current && path.includes(triggerRef.current)) return
      if (menuRef.current && path.includes(menuRef.current)) return
      setOpen(false)
    }
    // Capture phase: the popover card calls stopPropagation on mousedown, which
    // would otherwise swallow a bubbling listener and leave the menu stuck open.
    document.addEventListener("mousedown", onDown, true)
    return () => document.removeEventListener("mousedown", onDown, true)
  }, [open])

  useEffect(() => {
    if (!open) setQuery("")
  }, [open])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (l) =>
        l.label.toLowerCase().includes(q) ||
        l.id.toLowerCase().includes(q) ||
        l.native?.toLowerCase().includes(q)
    )
  }, [options, query])

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={buttonClassName}>
        <span className="min-w-0 truncate">
          {display === "label"
            ? current?.label || value
            : current?.native || current?.label || value}
        </span>
        <ChevronDown size={13} className="shrink-0 opacity-60" />
      </button>

      {open && (
        <div
          ref={menuRef}
          className={`absolute top-full z-10 mt-1.5 overflow-hidden border border-gray-200 bg-white ${
            align === "right" ? "right-0" : "left-0"
          } ${menuClassName}`}
          style={{ boxShadow: "0 3px 10px -6px rgba(20,24,40,0.12), 0 8px 16px -12px rgba(20,24,40,0.12)" }}>
          {searchable && (
            <div className="flex items-center gap-2 border-b border-gray-100 px-3 py-2">
              <Search size={14} className="shrink-0 text-gray-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search languages"
                className="w-full bg-transparent text-sm text-gray-700 placeholder:text-gray-400 focus:outline-none"
              />
            </div>
          )}

          <div className="wl-scroll max-h-64 overflow-y-auto py-1.5">
            {filtered.length === 0 ? (
              <p className="px-3.5 py-2 text-sm text-gray-400">No matches</p>
            ) : (
              filtered.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    onChange(l.id)
                    setOpen(false)
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-sm text-gray-700 hover:bg-[oklch(0.96_0.025_270)]">
                  <span className="min-w-0 truncate">
                    {l.native || l.label}
                    {l.native && <span className="ml-2 text-gray-400">{l.label}</span>}
                  </span>
                  {l.id === value && (
                    <Check size={15} className="shrink-0 text-[oklch(0.55_0.16_270)]" />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
