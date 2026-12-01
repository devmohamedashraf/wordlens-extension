// Saved words live in chrome.storage.local (no backend needed for testing).
// Swap these three functions for fetch() calls when the Node backend exists.
import type { WordData } from "./api"

export interface SavedWord {
  id: string
  word: string
  translation: string
  definition: string
  phonetic: string
  sentence: string
  sourceLang: string
  targetLang: string
  audioUrl: string
  sourceUrl: string
  pageTitle: string
  timestamp: string
  /** What was selected. Older entries have no kind and are single words. */
  kind?: "word" | "phrase" | "passage"
}

const KEY = "savedWords"

export async function getSavedWords(): Promise<SavedWord[]> {
  const stored = await chrome.storage.local.get(KEY)
  return (stored[KEY] as SavedWord[]) || []
}

export async function saveWord(
  data: WordData,
  targetLang: string,
  sentence: string,
  kind: SavedWord["kind"] = "word"
): Promise<SavedWord | null> {
  const words = await getSavedWords()
  if (words.some((saved) =>
    saved.word.toLocaleLowerCase() === data.word.toLocaleLowerCase() &&
    saved.targetLang === targetLang
  )) return null
  const entry: SavedWord = {
    id: crypto.randomUUID(),
    word: data.word,
    translation: data.translation,
    definition: data.definitions[0]?.definition || "",
    phonetic: data.phonetic,
    sentence,
    sourceLang: data.detectedSource,
    targetLang,
    audioUrl: data.audioUrl,
    sourceUrl: window.location.href,
    pageTitle: document.title,
    timestamp: new Date().toISOString(),
    kind
  }
  words.unshift(entry)
  await chrome.storage.local.set({ [KEY]: words })
  return entry
}

export async function removeSavedWord(id: string): Promise<void> {
  const words = await getSavedWords()
  await chrome.storage.local.set({ [KEY]: words.filter((w) => w.id !== id) })
}

export async function setSavedWords(words: SavedWord[]): Promise<void> {
  await chrome.storage.local.set({ [KEY]: words })
}
