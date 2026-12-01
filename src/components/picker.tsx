import { Check, ChevronDown, ChevronUp, Search } from "lucide-react"
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react"

import { ALL_LANGUAGES, LANGUAGES } from "../lib/languages"

// One select picker for the whole extension (card, popup, dashboard).
// Styles live in picker.css; each surface imports that file into its own
// stylesheet so the picker looks the same everywhere.

export interface PickerOption {
  id: string
  label: string
  /** Secondary text, e.g. a language's own name. */
  native?: string
  /** Number shown on the right, e.g. how many saved items. */
  count?: number
}

interface Section {
  title?: string
  items: PickerOption[]
  /** A thin line after this section. */
  separated?: boolean
}

export interface PickerProps {
  value: string
  onChange: (id: string) => void
  /** Accessible name for the list, e.g. "Translate into". */
  label: string
  options: PickerOption[]
  /** "pill" for language choices, "field" for filters and settings. */
  variant?: "pill" | "field"
  size?: "md" | "lg"
  tone?: "default" | "danger"
  /** Show a search box and filter as you type (long lists). */
  searchable?: boolean
  searchPlaceholder?: string
  /** Ids shown first under "Recent" when not searching. */
  recent?: string[]
  /** Ids pinned to the top, followed by a separator (e.g. "All languages"). */
  pinned?: string[]
  align?: "left" | "right"
  menuWidth?: number
  disabled?: boolean
  /** Trigger text when it should differ from the option label. */
  triggerLabel?: ReactNode
  /** Show the selected option's count inside a field trigger. */
  showCountInTrigger?: boolean
  onOpenChange?: (open: boolean) => void
}

function Highlight({ text, query }: { text: string; query: string }) {
  const i = query ? text.toLowerCase().indexOf(query) : -1
  if (i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <b>{text.slice(i, i + query.length)}</b>
      {text.slice(i + query.length)}
    </>
  )
}

export function Picker({
  value,
  onChange,
  label,
  options,
  variant = "field",
  size = "md",
  tone = "default",
  searchable = false,
  searchPlaceholder = "Search",
  recent = [],
  pinned = [],
  align = "left",
  menuWidth,
  disabled,
  triggerLabel,
  showCountInTrigger,
  onOpenChange
}: PickerProps) {
  const [open, setOpenState] = useState(false)
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const q = query.trim().toLowerCase()
  const current = options.find((o) => o.id === value)

  const setOpen = (next: boolean) => {
    setOpenState(next)
    onOpenChange?.(next)
    if (!next) setQuery("")
  }

  const byId = useMemo(() => new Map(options.map((o) => [o.id, o])), [options])
  const sections: Section[] = useMemo(() => {
    if (q) {
      const hits = options
        .filter(
          (o) =>
            o.label.toLowerCase().includes(q) ||
            o.native?.toLowerCase().includes(q) ||
            o.id.toLowerCase() === q
        )
        .sort((a, b) => Number(!a.label.toLowerCase().startsWith(q)) - Number(!b.label.toLowerCase().startsWith(q)))
      return [{ items: hits }]
    }
    const pinnedItems = pinned.map((id) => byId.get(id)).filter((o): o is PickerOption => !!o)
    const recentItems = recent.map((id) => byId.get(id)).filter((o): o is PickerOption => !!o)
    const rest = options.filter((o) => !pinned.includes(o.id))
    const out: Section[] = []
    if (pinnedItems.length) out.push({ items: pinnedItems, separated: true })
    if (recentItems.length) out.push({ title: "Recent", items: recentItems })
    out.push({ title: recentItems.length ? "All languages" : undefined, items: rest })
    return out
  }, [q, options, pinned, recent, byId])
  const flat = sections.flatMap((s) => s.items)

  // Open on the selected item so arrow keys start from it.
  useEffect(() => {
    if (!open) return
    const i = flat.findIndex((o) => o.id === value)
    setActive(q || i < 0 ? 0 : i)
    if (!searchable) menuRef.current?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, q])

  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" })
  }, [active, open])

  // Close on outside clicks; composedPath sees through shadow DOM.
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && e.composedPath().includes(rootRef.current)) return
      setOpen(false)
    }
    document.addEventListener("mousedown", onDown, true)
    return () => document.removeEventListener("mousedown", onDown, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const pick = (id: string) => {
    setOpen(false)
    triggerRef.current?.focus()
    if (id !== value) onChange(id)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActive((i) => Math.min(i + 1, flat.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === "Home") {
      e.preventDefault()
      setActive(0)
    } else if (e.key === "End") {
      e.preventDefault()
      setActive(flat.length - 1)
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (flat[active]) pick(flat[active].id)
    } else if (e.key === "Escape") {
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
      triggerRef.current?.focus()
    } else if (e.key === "Tab") {
      setOpen(false)
    } else if (!searchable && e.key.length === 1 && /\S/.test(e.key)) {
      // Short menus: jump to the next item starting with that letter.
      const k = e.key.toLowerCase()
      const n = flat.length
      for (let step = 1; step <= n; step++) {
        const i = (active + step) % n
        if (flat[i].label.toLowerCase().startsWith(k)) {
          setActive(i)
          break
        }
      }
    }
  }

  const Chevron = open ? ChevronUp : ChevronDown
  let index = -1

  return (
    <div className="wlp" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current?.label ?? value}`}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault()
            setOpen(true)
          }
        }}
        className={`wlp-trigger ${variant === "pill" ? "wlp-pill" : "wlp-field"}${size === "lg" ? " wlp-lg" : ""}${
          tone === "danger" && !open ? " wlp-danger" : ""
        }`}>
        <span>{triggerLabel ?? current?.label ?? value}</span>
        {showCountInTrigger && current?.count !== undefined && <span className="wlp-tcount">{current.count}</span>}
        <Chevron className="wlp-chev" size={12} strokeWidth={2.2} aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={menuRef}
          tabIndex={-1}
          onKeyDown={onKeyDown}
          className={`wlp-menu ${align === "right" ? "wlp-right" : "wlp-left"}`}
          style={{ width: menuWidth ?? (searchable ? 264 : 208) }}>
          {searchable && (
            <label className="wlp-search">
              <Search size={14} aria-hidden="true" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={flat[active] ? `${listId}-${active}` : undefined}
              />
            </label>
          )}
          <div className="wlp-list" ref={listRef} id={listId} role="listbox" aria-label={label}>
            {flat.length === 0 && <p className="wlp-empty">No matches for “{query.trim()}”.</p>}
            {sections.map((section, s) => (
              <div key={`${section.title ?? "s"}-${s}`}>
                {section.title && <p className="wlp-sec">{section.title}</p>}
                {section.items.map((o) => {
                  index++
                  const i = index
                  const selected = o.id === value
                  return (
                    <button
                      key={`${s}-${o.id}`}
                      id={`${listId}-${i}`}
                      type="button"
                      role="option"
                      tabIndex={-1}
                      aria-selected={selected}
                      data-index={i}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => pick(o.id)}
                      className={`wlp-opt${i === active && !selected ? " wlp-active" : ""}`}>
                      <span className="wlp-name"><Highlight text={o.label} query={q} /></span>
                      {o.native && (
                        <span className="wlp-native" lang={o.id}><Highlight text={o.native} query={q} /></span>
                      )}
                      <span className="wlp-end">
                        {o.count !== undefined && <span className="wlp-count">{o.count}</span>}
                        {selected ? (
                          <Check className="wlp-check" size={15} strokeWidth={2.4} aria-hidden="true" />
                        ) : i === active ? (
                          <span className="wlp-enter" aria-hidden="true">↵</span>
                        ) : (
                          <span className="wlp-check" />
                        )}
                      </span>
                    </button>
                  )
                })}
                {section.separated && <div className="wlp-sep" />}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// Every Google Translate language, with its own name where we have it.
const NATIVE = new Map(LANGUAGES.map((l) => [l.id, l.native]))
export const LANGUAGE_OPTIONS: PickerOption[] = ALL_LANGUAGES.map((l) => ({ ...l, native: NATIVE.get(l.id) }))

type LanguagePickerProps = Omit<PickerProps, "options" | "searchable" | "variant" | "searchPlaceholder">

export function LanguagePicker(props: LanguagePickerProps) {
  return (
    <Picker
      {...props}
      options={LANGUAGE_OPTIONS}
      variant="pill"
      searchable
      searchPlaceholder="Search languages"
    />
  )
}
