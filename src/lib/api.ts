import type { PlayAudioMessage } from "./tts"

const DICTIONARY_API_BASE = "https://api.dictionaryapi.dev/api/v2/entries/en"
const FALLBACK_DICTIONARY_API_BASE = "https://api.datamuse.com/words"
const TRANSLATE_API_BASE = "https://translate.googleapis.com/translate_a/single"
const TRANSLATE_DICT_API_BASE = "https://translate.googleapis.com/translate_a/t"
const MYMEMORY_API_BASE = "https://api.mymemory.translated.net/get"
const DICTIONARY_TIMEOUT_MS = 3000
const PARTS_OF_SPEECH: Record<string, string> = {
  n: "noun",
  v: "verb",
  adj: "adjective",
  adv: "adverb"
}

export interface Definition {
  partOfSpeech: string
  definition: string
}

export interface WordData {
  word: string
  phonetic: string
  audioUrl: string
  definitions: Definition[]
  translation: string
  detectedSource: string // language code auto-detected by the translator
}

interface TranslateResult {
  text: string
  detectedSource: string
}

export class LookupError extends Error {}

const TRANSLATE_TIMEOUT_MS = 6000

// The free, key-less Google endpoints get rate-limited per network (HTTP 429
// with an "unusual traffic" page), and each client id is limited separately.
// So try several translators in order and use the first that answers.

// Endpoint used by Google's own dictionary extension.
// Shape with sl=auto: [["translated", "en"]]
async function translateGoogleDict(text: string, targetLang: string): Promise<TranslateResult> {
  const params = new URLSearchParams({ client: "dict-chrome-ex", sl: "auto", tl: targetLang, q: text })
  const res = await fetch(`${TRANSLATE_DICT_API_BASE}?${params}`, {
    signal: AbortSignal.timeout(TRANSLATE_TIMEOUT_MS)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  const first = Array.isArray(data) ? data[0] : null
  const translated = Array.isArray(first) ? first[0] : first
  if (typeof translated !== "string" || !translated) throw new Error("Unexpected response")
  return { text: translated, detectedSource: Array.isArray(first) && typeof first[1] === "string" ? first[1] : "" }
}

// Shape: [[[ "translated", "original", ...], ...], null, "en", ...]
async function translateGoogleGtx(text: string, targetLang: string): Promise<TranslateResult> {
  const params = new URLSearchParams({ client: "gtx", sl: "auto", tl: targetLang, dt: "t", q: text })
  const res = await fetch(`${TRANSLATE_API_BASE}?${params}`, {
    signal: AbortSignal.timeout(TRANSLATE_TIMEOUT_MS)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  const translated = (data[0] || []).map((seg: any) => seg[0]).join("")
  if (!translated) throw new Error("Unexpected response")
  return { text: translated, detectedSource: data[2] || "" }
}

// MyMemory: a different provider, so it still works when Google blocks us.
// It uses ISO codes ("he", not Google's legacy "iw") and caps input at 500 chars.
const MYMEMORY_CODES: Record<string, string> = { iw: "he", jw: "jv" }
async function translateMyMemory(text: string, targetLang: string): Promise<TranslateResult> {
  const params = new URLSearchParams({
    q: text.slice(0, 500),
    langpair: `autodetect|${MYMEMORY_CODES[targetLang] || targetLang}`
  })
  const res = await fetch(`${MYMEMORY_API_BASE}?${params}`, {
    signal: AbortSignal.timeout(TRANSLATE_TIMEOUT_MS)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  const translated = data?.responseData?.translatedText
  if (data?.responseStatus !== 200 || data?.quotaFinished || typeof translated !== "string" || !translated)
    throw new Error(data?.responseDetails || "Unexpected response")
  return { text: translated, detectedSource: data.responseData.detectedLanguage || "" }
}

const TRANSLATORS: [string, typeof translateGoogleDict][] = [
  ["google-dict", translateGoogleDict],
  ["google-gtx", translateGoogleGtx],
  ["mymemory", translateMyMemory]
]

export async function translate(text: string, targetLang: string): Promise<TranslateResult> {
  const failures: string[] = []
  for (const [name, translator] of TRANSLATORS) {
    try {
      return await translator(text, targetLang)
    } catch (err) {
      failures.push(`${name}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  console.warn("[wordlens] every translator failed", failures)
  const offline = typeof navigator !== "undefined" && navigator.onLine === false
  throw new LookupError(
    offline
      ? "You're offline. Connect to the internet to translate."
      : "Translation services aren't answering right now. Try again in a minute."
  )
}

const emptyDictionary = () => ({
  phonetic: "",
  audioUrl: "",
  definitions: [] as Definition[]
})

// Datamuse definitions come from Wiktionary and WordNet. The dictionary API
// sometimes times out, so use this as a best-effort fallback for single words.
async function fetchFallbackDictionary(
  word: string
): Promise<Pick<WordData, "phonetic" | "audioUrl" | "definitions">> {
  try {
    const params = new URLSearchParams({
      sp: word,
      qe: "sp",
      md: "dr",
      ipa: "1",
      max: "1"
    })
    const res = await fetch(`${FALLBACK_DICTIONARY_API_BASE}?${params}`, {
      signal: AbortSignal.timeout(DICTIONARY_TIMEOUT_MS)
    })
    if (!res.ok) return emptyDictionary()
    const [entry] = (await res.json()) as { word: string; defs?: string[]; tags?: string[] }[]
    if (entry?.word.toLowerCase() !== word.toLowerCase()) return emptyDictionary()

    const phonetic = entry.tags?.find((tag) => tag.startsWith("ipa_pron:"))?.slice(9)
    const definitions = (entry.defs || []).slice(0, 3).map((raw) => {
      const separator = raw.indexOf("\t")
      const partOfSpeech = separator < 0 ? "" : raw.slice(0, separator)
      return {
        partOfSpeech: PARTS_OF_SPEECH[partOfSpeech] || partOfSpeech,
        definition: separator < 0 ? raw : raw.slice(separator + 1).trim()
      }
    })
    return { phonetic: phonetic ? `/${phonetic}/` : "", audioUrl: "", definitions }
  } catch {
    return emptyDictionary()
  }
}

// English definitions/phonetic/audio are optional. Bound the wait so an
// unresponsive dictionary service cannot hold up the translation tooltip.
async function fetchDictionary(
  word: string
): Promise<Pick<WordData, "phonetic" | "audioUrl" | "definitions">> {
  if (word.includes(" ")) return emptyDictionary()
  try {
    const res = await fetch(
      `${DICTIONARY_API_BASE}/${encodeURIComponent(word.toLowerCase())}`,
      { signal: AbortSignal.timeout(DICTIONARY_TIMEOUT_MS) }
    )
    if (res.ok) {
      const data = await res.json()
      const entry = data[0]
      const audioUrl =
        entry.phonetics?.find((p: any) => p.audio && p.audio.length > 0)?.audio || ""
      const phonetic = entry.phonetic || entry.phonetics?.find((p: any) => p.text)?.text || ""
      const definitions: Definition[] = (entry.meanings || [])
        .slice(0, 3)
        .map((m: any) => ({
          partOfSpeech: m.partOfSpeech || "",
          definition: m.definitions?.[0]?.definition || ""
        }))
        .filter((d: Definition) => d.definition)
      return { phonetic, audioUrl, definitions }
    }
  } catch {
    // Try the fallback for network errors and timeouts as well as HTTP errors.
  }
  return fetchFallbackDictionary(word)
}

export function isEnglishSource(detected: string): boolean {
  return !detected || detected === "auto" || detected.toLowerCase().split("-")[0] === "en"
}

export async function fetchWordData(word: string, targetLang: string): Promise<WordData> {
  const clean = word.trim()
  const [translation, dict] = await Promise.all([
    translate(clean, targetLang),
    fetchDictionary(clean)
  ])

  // The dictionary is English only. When the word was found to be in another
  // language, its English pronunciation and definitions describe a different
  // word, so they are left out. (The lookup ran alongside the translation to
  // save time; an unknown source counts as English.)
  if (!isEnglishSource(translation.detectedSource)) Object.assign(dict, emptyDictionary())

  return {
    word: clean,
    phonetic: dict.phonetic,
    audioUrl: dict.audioUrl,
    definitions: dict.definitions,
    translation: translation.text || clean,
    detectedSource: translation.detectedSource
  }
}

export interface LookupMessage {
  type: "wl-lookup"
  word: string
  targetLang: string
}

export type LookupResponse = { ok: true; data: WordData } | { ok: false; error: string }

const GENERIC_LOOKUP_ERROR = "Couldn't look up this word. Try again."

// Run the lookup in the background service worker. Requests from there come
// from the extension (covered by host_permissions), so the host page's CORS
// and CSP rules can't block them the way they can block a content script.
export async function lookupWord(word: string, targetLang: string): Promise<WordData> {
  const message: LookupMessage = { type: "wl-lookup", word, targetLang }
  let response: LookupResponse | undefined
  try {
    response = await chrome.runtime.sendMessage(message)
  } catch {
    // The extension was reloaded or updated after this page loaded.
    throw new LookupError("wordlens was updated. Refresh this page to keep translating.")
  }
  if (!response) throw new LookupError(GENERIC_LOOKUP_ERROR)
  if (!response.ok) throw new LookupError(response.error)
  return response.data
}

export async function handleLookup(message: LookupMessage): Promise<LookupResponse> {
  try {
    return { ok: true, data: await fetchWordData(message.word, message.targetLang) }
  } catch (err) {
    return { ok: false, error: err instanceof LookupError ? err.message : GENERIC_LOOKUP_ERROR }
  }
}

// Playback happens in an offscreen document, not here. A content script runs
// inside the host page and is subject to that page's CSP, which can silently
// block cross-origin <audio> even via blob URLs — the offscreen document is
// a plain extension page with no such restriction. See src/offscreen/index.ts
// and src/background/index.ts.
// Every request carries an id: the offscreen player can receive the same
// request twice (straight from the sender and relayed by the background
// worker) and uses the id to play it once.
export function playAudio(text: string, lang: string, audioUrl?: string, id?: string) {
  const message: PlayAudioMessage = {
    type: "wl-play-audio",
    text,
    lang,
    audioUrl,
    id: id ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  }
  chrome.runtime.sendMessage(message).catch(() => {})
}

const PREF_KEY = "targetLang"

export async function getTargetLang(): Promise<string> {
  try {
    const stored = await chrome.storage.local.get(PREF_KEY)
    return (stored[PREF_KEY] as string) || "ar"
  } catch {
    return "ar"
  }
}

export function setTargetLang(lang: string): void {
  chrome.storage.local.set({ [PREF_KEY]: lang }).catch(() => {})
}
