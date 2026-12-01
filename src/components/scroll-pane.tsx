import { useLayoutEffect, useRef, type ReactNode } from "react"

// A scrolling block of text without the system scrollbar. The text fades out
// at an edge when there's more past it, and a thin accent line beside it
// shows where you are. Styles live in src/style.css (.wl-scrollpane).
export function ScrollPane({ className = "", dir, lang, children }: {
  /** Classes for the scrolling element: text styles and a max height. */
  className?: string
  dir?: "rtl" | "ltr"
  lang?: string
  children: ReactNode
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const wrap = wrapRef.current
    const el = scrollRef.current
    const thumb = thumbRef.current
    if (!wrap || !el || !thumb) return

    const update = () => {
      const max = el.scrollHeight - el.clientHeight
      const overflow = max > 1
      wrap.toggleAttribute("data-overflow", overflow)
      // Fade only the edges that have more text past them.
      el.style.setProperty("--wl-ft", `${overflow ? Math.min(20, el.scrollTop) : 0}px`)
      el.style.setProperty("--wl-fb", `${overflow ? Math.min(24, Math.max(0, max - el.scrollTop)) : 0}px`)
      if (!overflow) return
      const track = (thumb.parentElement?.clientHeight ?? 0)
      const h = Math.max(16, track * (el.clientHeight / el.scrollHeight))
      thumb.style.height = `${h}px`
      thumb.style.transform = `translateY(${(el.scrollTop / max) * (track - h)}px)`
    }

    update()
    el.addEventListener("scroll", update, { passive: true })
    // Text can arrive or reflow after mount (translation loads, fonts, width).
    const resize = new ResizeObserver(update)
    resize.observe(el)
    if (el.firstElementChild) resize.observe(el.firstElementChild)
    return () => {
      el.removeEventListener("scroll", update)
      resize.disconnect()
    }
  }, [children])

  return (
    <div ref={wrapRef} className="wl-scrollpane" dir={dir}>
      <div ref={scrollRef} className={`wl-scroll wl-scroll-fade overflow-y-auto ${className}`} dir={dir} lang={lang}>
        <div>{children}</div>
      </div>
      <span className="wl-track" aria-hidden="true">
        <i ref={thumbRef} />
      </span>
    </div>
  )
}
