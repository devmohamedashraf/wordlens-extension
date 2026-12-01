export type SelectionKind = "word" | "phrase" | "passage"

export function isPhraseSelection(text: string): boolean {
  return /\s/.test(text.trim())
}

// A phrase is a few words read as one unit ("largely without trouble");
// anything longer, or containing a sentence break, is a passage.
const PHRASE_MAX_WORDS = 6

export function selectionKind(text: string): SelectionKind {
  const clean = text.trim()
  if (!isPhraseSelection(clean)) return "word"
  const words = clean.split(/\s+/).length
  const hasSentenceBreak = /[.!?;]\s+\S/.test(clean)
  return words <= PHRASE_MAX_WORDS && !hasSentenceBreak ? "phrase" : "passage"
}
