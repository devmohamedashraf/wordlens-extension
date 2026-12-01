import type { ReactNode } from "react"

// Pieces shared by the translation card and the saved-word card, so both
// look and behave the same.

export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return
    } catch {
      // Clipboard API may be unavailable on non-secure pages.
    }
  }
  const selection = window.getSelection()
  const ranges = selection
    ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange())
    : []
  const input = document.createElement("textarea")
  input.value = text
  input.readOnly = true
  input.style.cssText = "position:fixed;left:-9999px;opacity:0;pointer-events:none"
  document.body.appendChild(input)
  try {
    input.select()
    if (!document.execCommand("copy")) throw new Error("Copy failed")
  } finally {
    input.remove()
    selection?.removeAllRanges()
    ranges.forEach((range) => selection?.addRange(range))
  }
}

// The context sentence with the selection in bold.
export function Context({ sentence: raw, text }: { sentence: string; text: string }) {
  // The page's own quote marks would double up with ours.
  const sentence = raw.replace(/^["“”'‘’]+|["“”'‘’]+$/g, "").trim()
  const i = sentence.toLowerCase().indexOf(text.toLowerCase())
  if (i < 0) return <>“{sentence}”</>
  return (
    <>
      “{sentence.slice(0, i)}
      <b className="font-semibold text-[#14161a] dark:text-[#ececee]">{sentence.slice(i, i + text.length)}</b>
      {sentence.slice(i + text.length)}”
    </>
  )
}

export function IconButton({ label, onClick, children, tone = "grey", disabled }: {
  label: string
  onClick: () => void
  children: ReactNode
  tone?: "grey" | "violet"
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full transition-[background-color,transform] duration-150 ease-out active:scale-[0.94] disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-(--wl-accent) ${
        tone === "violet"
          ? "text-(--wl-accent) hover:bg-(--wl-accent-pill) dark:text-(--wl-accent-ink) dark:hover:bg-(--wl-accent-pill)"
          : "text-[#5d6270] hover:bg-[#e9eaee] dark:text-[#a3a5ac] dark:hover:bg-[#2d2e33]"
      }`}>
      {children}
    </button>
  )
}

