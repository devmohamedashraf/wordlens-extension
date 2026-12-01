import { createRoot } from "react-dom/client"
import { createElement } from "react"

import { HoverCard } from "../components/hover-card"
import { ACCENT_KEY, getAccent } from "../lib/accent"
import { HIGHLIGHT_KEY, getHighlightStyle } from "../lib/prefs"
import { getSavedWords, removeSavedWord, type SavedWord } from "../lib/store"
import { buildMatcher, findMatches, highlightKey, joinParts, segmentsFor } from "./highlight-match"
import { highlightCss } from "./highlight-style"
import { getShadowHost, getShadowRoot } from "./shadow"
import { extensionAlive } from "./alive"

const HL_CLASS = "wl-highlight"
const PROSE_SELECTOR = "p, blockquote, li, dd, dt, figcaption"
const PAGE_CHROME_SELECTOR = [
  "nav", "aside", "header", "footer", "button", "a", "svg", "form",
  "[role='navigation']", "[role='complementary']", "[role='menu']", "[role='toolbar']",
  "[role='search']", "[role='dialog']", "[aria-hidden='true']",
  ".sidebar", "#sidebar", ".sidenav", ".side-nav", "#secondary"
].join(", ")
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "CODE", "PRE"])

// saved text (highlightKey) -> every saved entry for it (across languages)
let wordMap = new Map<string, SavedWord[]>()

function shouldSkip(node: Node, readingRoot: Element | null): boolean {
  let el = node.parentElement
  if (!el?.closest(PROSE_SELECTOR)) return true
  if (readingRoot && !readingRoot.contains(el)) return true
  while (el && el !== document.body) {
    if (el.id === "wordlens-host") return true
    if (SKIP_TAGS.has(el.tagName) || el.matches(PAGE_CHROME_SELECTOR)) return true
    if (el.classList.contains(HL_CLASS)) return true
    if (el.isContentEditable) return true
    el = el.parentElement
  }
  return false
}

let matchCounter = 0

// Wrap each part of a match in a highlight span. A phrase or passage can
// cross inline tags (links, italics), so one match may become several spans
// sharing a data-match id; they light up together on hover.
function highlightBlock(nodes: Text[], matcher: RegExp) {
  const parts = nodes.map((n) => n.nodeValue || "")
  const joined = joinParts(parts)
  const matches = findMatches(joined.text, matcher)
  if (!matches.length) return

  const perNode = new Map<number, { start: number; end: number; key: string; id: string }[]>()
  for (const m of matches) {
    const id = String(++matchCounter)
    for (const seg of segmentsFor(m, joined, parts.map((p) => p.length))) {
      const list = perNode.get(seg.part) || []
      list.push({ start: seg.start, end: seg.end, key: m.key, id })
      perNode.set(seg.part, list)
    }
  }

  perNode.forEach((segs, p) => {
    const node = nodes[p]
    const text = node.nodeValue || ""
    const frag = document.createDocumentFragment()
    let last = 0
    for (const seg of segs.sort((x, y) => x.start - y.start)) {
      if (seg.start > last) frag.appendChild(document.createTextNode(text.slice(last, seg.start)))
      const span = document.createElement("span")
      span.className = HL_CLASS
      span.dataset.word = seg.key
      span.dataset.match = seg.id
      span.textContent = text.slice(seg.start, seg.end)
      frag.appendChild(span)
      last = seg.end
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)))
    node.parentNode?.replaceChild(frag, node)
  })
}

function scan() {
  const matcher = buildMatcher([...wordMap.keys()])
  if (!matcher) return
  // Prefer the reading area. On pages without one, still require prose nodes
  // and exclude navigation, sidebars and interactive UI.
  const articles = [...document.querySelectorAll("article")]
  const readingRoot = document.querySelector("main, [role='main']") ||
    articles.reduce<Element | null>((longest, article) =>
      !longest || (article.textContent?.length || 0) > (longest.textContent?.length || 0)
        ? article
        : longest, null)
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.nodeValue?.trim() && !shouldSkip(n, readingRoot)
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT
  })
  // Group text nodes by their paragraph (or other prose block), so phrases
  // that run across inline tags are matched as one piece of text.
  const blocks = new Map<Element, Text[]>()
  let n: Node | null
  while ((n = walker.nextNode())) {
    const block = n.parentElement?.closest(PROSE_SELECTOR)
    if (!block) continue
    const list = blocks.get(block) || []
    list.push(n as Text)
    blocks.set(block, list)
  }
  // Collect first, then mutate — mutating during the walk breaks the walker.
  blocks.forEach((nodes) => highlightBlock(nodes, matcher))
}

function unwrapAll() {
  const parents = new Set<Node>()
  document.querySelectorAll(`.${HL_CLASS}`).forEach((span) => {
    const parent = span.parentNode
    if (!parent) return
    parent.replaceChild(document.createTextNode(span.textContent || ""), span)
    parents.add(parent)
  })
  // Merge the split text back together so the next scan sees whole runs.
  parents.forEach((p) => p.normalize())
}

// --- Word card (opens on click) --------------------------------------------
let cardMount: HTMLDivElement | null = null
let cardRoot: ReturnType<typeof createRoot> | null = null
let activeWord: string | null = null

function renderCard(entries: SavedWord[]) {
  cardRoot?.render(createElement(HoverCard, {
    entries,
    onClose: hideCard,
    onRemove: removeSavedWord
  }))
}

function showCard(span: HTMLElement) {
  const entries = wordMap.get(span.dataset.word || "")
  if (!entries?.length) return
  activeWord = span.dataset.word || null

  const root = getShadowRoot()
  if (!cardMount) {
    cardMount = document.createElement("div")
    cardMount.id = "wl-card"
    cardMount.style.position = "absolute"
    cardMount.style.transform = "translateX(-50%)"
    cardMount.style.pointerEvents = "auto"
    root.appendChild(cardMount)
    cardRoot = createRoot(cardMount)
  }

  const rect = span.getBoundingClientRect()
  cardMount.style.left = `${rect.left + window.scrollX + rect.width / 2}px`
  cardMount.style.top = `${rect.bottom + window.scrollY + 6}px`
  cardMount.style.display = "block"
  renderCard(entries)
}

function hideCard() {
  activeWord = null
  if (cardMount) cardMount.style.display = "none"
}

async function refresh(isActive: () => boolean) {
  const words = await getSavedWords()
  if (!isActive()) return
  wordMap = new Map()
  for (const w of words) {
    const key = highlightKey(w.word)
    const list = wordMap.get(key) || []
    list.push(w)
    wordMap.set(key, list)
  }
  unwrapAll()
  scan()
  if (activeWord) {
    const entries = wordMap.get(activeWord)
    if (entries?.length) renderCard(entries)
    else hideCard()
  }
}

// (Re)write the page stylesheet for highlights from the current settings.
async function injectHighlightStyle() {
  const [style, accent] = await Promise.all([getHighlightStyle(), getAccent()])
  let el = document.getElementById("wl-highlight-style") as HTMLStyleElement | null
  if (!el) {
    el = document.createElement("style")
    el.id = "wl-highlight-style"
    document.head.appendChild(el)
  }
  el.textContent = highlightCss(HL_CLASS, style, accent.hue, accent.chroma)
}

export function initHighlight(): () => void {
  let active = true
  let highlighting = false
  let rescan: ReturnType<typeof setTimeout> | null = null
  let preferenceVersion = 0
  let refreshVersion = 0
  const refreshActive = () => {
    const version = ++refreshVersion
    return refresh(() => active && highlighting && version === refreshVersion).catch(() => {})
  }

  const disable = () => {
    highlighting = false
    refreshVersion++
    if (rescan !== null) clearTimeout(rescan)
    rescan = null
    hideCard()
    cardRoot?.unmount()
    cardRoot = null
    cardMount?.remove()
    cardMount = null
    wordMap = new Map()
    unwrapAll()
    document.getElementById("wl-highlight-style")?.remove()
  }

  const enable = () => {
    if (!active || highlighting) return
    highlighting = true
    injectHighlightStyle().catch(() => {})
    refreshActive()
    // One delayed re-scan covers most late-loading content.
    rescan = setTimeout(() => {
      if (highlighting) refreshActive()
    }, 1500)
  }

  // Keep the highlights and the open card in sync with storage and settings.
  const onStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }, area: string) => {
    if (area !== "local") return
    if (changes.highlightSavedWords) {
      preferenceVersion++
      if (changes.highlightSavedWords.newValue === false) disable()
      else enable()
    }
    if (changes.savedWords && highlighting) refreshActive()
    if ((changes[HIGHLIGHT_KEY] || changes[ACCENT_KEY]) && highlighting) injectHighlightStyle().catch(() => {})
  }
  chrome.storage.onChanged.addListener(onStorageChange)
  const initialVersion = preferenceVersion
  chrome.storage.local
    .get("highlightSavedWords")
    .then((stored) => {
      if (active && preferenceVersion === initialVersion && stored.highlightSavedWords !== false) enable()
    })
    .catch(() => {})

  // Open the card on click; close when clicking anywhere else or pressing Esc.
  const onClick = (e: MouseEvent) => {
    if (!extensionAlive()) return
    // Clicks inside our shadow overlay (e.g. the speaker button) keep it open.
    const host = getShadowHost()
    if (host && e.composedPath().includes(host)) return

    const t = e.target as HTMLElement
    if (t?.classList?.contains(HL_CLASS)) {
      e.stopPropagation()
      showCard(t)
    } else {
      hideCard()
    }
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") hideCard()
  }
  // A phrase split across inline tags is several spans; hover them as one.
  const setGroupHover = (e: MouseEvent, on: boolean) => {
    const t = e.target as HTMLElement
    const id = t?.classList?.contains(HL_CLASS) ? t.dataset.match : undefined
    if (!id) return
    document.querySelectorAll(`.${HL_CLASS}[data-match="${id}"]`).forEach((el) => el.classList.toggle("wl-hover", on))
  }
  const onOver = (e: MouseEvent) => setGroupHover(e, true)
  const onOut = (e: MouseEvent) => setGroupHover(e, false)
  document.addEventListener("click", onClick)
  document.addEventListener("keydown", onKeyDown)
  document.addEventListener("mouseover", onOver)
  document.addEventListener("mouseout", onOut)

  return () => {
    active = false
    try {
      chrome.storage.onChanged.removeListener(onStorageChange)
    } catch {
      // The extension was reloaded; nothing left to remove from.
    }
    document.removeEventListener("click", onClick)
    document.removeEventListener("keydown", onKeyDown)
    document.removeEventListener("mouseover", onOver)
    document.removeEventListener("mouseout", onOut)
    disable()
  }
}
