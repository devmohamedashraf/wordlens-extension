import { createRoot } from "react-dom/client"

import { BrandChip, PeekPill } from "../components/selection-chips"
import { SelectionPill } from "../components/selection-pill"
import { TranslateCard } from "../components/translate-card"
import { getTargetLang } from "../lib/api"
import { isInTargetLanguage } from "../lib/languages"
import { getSelectionStyle, type SelectionStyle } from "../lib/prefs"
import { isSiteAllowed } from "../lib/sites"
import { initHighlight } from "./highlight"
import { getTooltipTop } from "./placement"
import { selectionKind } from "./selection"
import { getShadowHost, getShadowRoot } from "./shadow"
import { extensionAlive } from "./alive"
import { uiScale, watchPageZoom } from "./page-zoom"

interface SelectionInfo {
  word: string
  sentence: string
  iconX: number // where the icon sits (mouse-release point)
  iconY: number
  tipX: number // where the tooltip anchors (under selection center)
  tipY: number
  topY: number // top of the selection, for opening the tooltip above it
}

// Pull the sentence containing `word` from the text node's surrounding text.
function extractSentence(range: Range, word: string): string {
  const container = range.startContainer
  const text = (container.textContent || "").replace(/\s+/g, " ").trim()
  if (!text) return ""
  const sentences = text.match(/[^.!?]+[.!?]*/g)
  if (!sentences) return text
  const match = sentences.find((s) => s.includes(word))
  return (match || text).trim()
}

let currentRoot: ReturnType<typeof createRoot> | null = null
let pending: SelectionInfo | null = null // selection awaiting a Translate click
let tooltipObserver: ResizeObserver | null = null
let positioningFrame: number | null = null

const PILL_WIDTH = 190 // Translate + three icon buttons
const CARD_WIDTH = 340

// The selection toolbar (Translate / Save / Listen / ⋯), at the pointer.
function showIcon(selection: SelectionInfo, style: Exclude<SelectionStyle, "direct">) {
  const shadowRoot = getShadowRoot()
  clearOverlay()
  pending = selection

  const viewportRight = window.scrollX + document.documentElement.clientWidth
  const mount = document.createElement("div")
  mount.id = "wordlens-mount"
  mount.style.position = "absolute"
  const pillWidth = PILL_WIDTH * uiScale()
  mount.style.left = `${Math.max(window.scrollX + 8, Math.min(selection.iconX, viewportRight - pillWidth - 12))}px`
  mount.style.top = `${selection.iconY}px`
  mount.style.pointerEvents = "auto"
  shadowRoot.appendChild(mount)

  // Swap the button for the card after this click finishes, not inside it.
  const openCard = () => {
    const target = pending
    if (target) queueMicrotask(() => renderTooltip(target))
  }

  currentRoot = createRoot(mount)
  currentRoot.render(
    style === "chip" ? (
      <BrandChip onTranslate={openCard} />
    ) : style === "peek" ? (
      <PeekPill text={selection.word} onTranslate={openCard} />
    ) : (
      <SelectionPill
        text={selection.word}
        sentence={selection.sentence}
        kind={selectionKind(selection.word)}
        onTranslate={openCard}
        onClose={clearOverlay}
      />
    )
  )
}

function renderTooltip(selection: SelectionInfo) {
  const shadowRoot = getShadowRoot()
  clearOverlay()

  const viewportWidth = document.documentElement.clientWidth
  const half = Math.min(CARD_WIDTH * uiScale(), Math.max(0, viewportWidth - 24)) / 2
  const minX = window.scrollX + half + 12
  const maxX = window.scrollX + viewportWidth - half - 12
  const clampedX = Math.min(Math.max(selection.tipX, minX), maxX)

  const mount = document.createElement("div")
  mount.id = "wordlens-mount"
  mount.style.position = "absolute"
  mount.style.left = `${clampedX}px`
  mount.style.top = `${selection.tipY}px`
  mount.style.transform = "translateX(-50%)"
  mount.style.pointerEvents = "auto"
  shadowRoot.appendChild(mount)

  currentRoot = createRoot(mount)
  currentRoot.render(
    <TranslateCard
      text={selection.word}
      sentence={selection.sentence}
      kind={selectionKind(selection.word)}
      onClose={clearOverlay}
    />
  )

  // Reposition after loading and whenever translated content changes height.
  const position = () => {
    if (!mount.isConnected) return
    const height = mount.getBoundingClientRect().height
    mount.style.top = `${getTooltipTop({
      height,
      tipY: selection.tipY,
      topY: selection.topY,
      scrollY: window.scrollY,
      viewportHeight: window.innerHeight
    })}px`
  }
  tooltipObserver = new ResizeObserver(position)
  tooltipObserver.observe(mount)
  positioningFrame = requestAnimationFrame(position)
}

// Remove whichever overlay (toolbar or card) is currently mounted.
function clearOverlay() {
  tooltipObserver?.disconnect()
  tooltipObserver = null
  if (positioningFrame !== null) cancelAnimationFrame(positioningFrame)
  positioningFrame = null
  const shadowRoot = getShadowRoot()
  pending = null
  const mount = shadowRoot.getElementById("wordlens-mount")
  if (mount) {
    currentRoot?.unmount()
    currentRoot = null
    mount.remove()
  }
}

function start(): () => void {
  let selectionTimer: ReturnType<typeof setTimeout> | null = null
  const onMouseUp = (e: MouseEvent) => {
    if (!extensionAlive()) return retire()
    // Ignore clicks on our own overlay.
    const host = getShadowHost()
    if (host && e.composedPath().includes(host)) return

    selectionTimer = setTimeout(() => {
      const sel = window.getSelection()
      const text = sel?.toString().replace(/\s+/g, " ").trim()

      // Allow words up to full sentences/short paragraphs; just cap the extreme.
      if (!text || text.length > 600) {
        return
      }

      const range = sel?.getRangeAt(0)
      if (!range) return

      const rect = range.getBoundingClientRect()
      const sentence = extractSentence(range, text)

      const info = {
        word: text,
        sentence,
        // Icon follows the pointer where the selection ended.
        iconX: e.pageX + 8,
        iconY: e.pageY + 8,
        // Tooltip anchors centered just below the selection.
        tipX: rect.left + window.scrollX + rect.width / 2,
        tipY: rect.bottom + window.scrollY + 8,
        topY: rect.top + window.scrollY
      }
      if (!extensionAlive()) return retire()
      Promise.all([getSelectionStyle(), getTargetLang()])
        .then(([style, targetLang]) => {
          // Already in the language it would be translated into: no toolbar.
          if (isInTargetLanguage(text, targetLang)) return
          if (style === "direct") renderTooltip(info)
          else showIcon(info, style)
        })
        .catch(() => {})
    }, 10)
  }

  const onMouseDown = (e: MouseEvent) => {
    const host = getShadowHost()
    if (host && e.composedPath().includes(host)) return
    clearOverlay()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") clearOverlay()
  }
  document.addEventListener("mouseup", onMouseUp)
  document.addEventListener("mousedown", onMouseDown)
  document.addEventListener("keydown", onKeyDown)

  const stopHighlight = initHighlight()
  const stopPageZoom = watchPageZoom()
  return () => {
    stopPageZoom()
    if (selectionTimer) clearTimeout(selectionTimer)
    document.removeEventListener("mouseup", onMouseUp)
    document.removeEventListener("mousedown", onMouseDown)
    document.removeEventListener("keydown", onKeyDown)
    clearOverlay()
    stopHighlight()
  }
}

let stop: (() => void) | null = null
let settingsVersion = 0

// Cut off from a reloaded extension: remove every listener and the overlay.
function retire() {
  try {
    stop?.()
  } catch {
    // Removing chrome.* listeners can throw once the context is gone.
  }
  stop = null
  try {
    chrome.storage.onChanged.removeListener(onSettingsChange)
  } catch {
    // Same.
  }
}

async function syncSiteAccess() {
  if (!extensionAlive()) return retire()
  const version = ++settingsVersion
  const allowed = await isSiteAllowed(location.hostname).catch(() => false)
  if (version !== settingsVersion) return
  if (allowed && !stop) stop = start()
  if (!allowed && stop) {
    stop()
    stop = null
  }
}

// Apply settings to open tabs immediately, without reloading their pages.
function onSettingsChange(changes: { [key: string]: chrome.storage.StorageChange }, area: string) {
  if (area === "local" && ["siteMode", "allowedSites", "excludedSites"].some((key) => changes[key])) {
    void syncSiteAccess()
  }
}
chrome.storage.onChanged.addListener(onSettingsChange)
void syncSiteAccess()
