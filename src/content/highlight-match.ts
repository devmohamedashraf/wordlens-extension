// Pure text matching for saved-word highlights, kept free of the DOM so it
// can be unit-tested. highlight.ts maps the results back onto text nodes.

/** How saved text is keyed: lowercase, whitespace collapsed (selections are
 *  saved with whitespace collapsed too). */
export const highlightKey = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase()

export interface Joined {
  /** The block's text with each whitespace run collapsed to one space. */
  text: string
  /** For each character of `text`: which part it came from, and where. */
  part: number[]
  offset: number[]
}

/** Join a block's text nodes into one string, keeping a map back to them. */
export function joinParts(parts: string[]): Joined {
  let text = ""
  const part: number[] = []
  const offset: number[] = []
  let lastWasSpace = true // also trims leading whitespace
  parts.forEach((value, p) => {
    for (let i = 0; i < value.length; i++) {
      const space = /\s/.test(value[i])
      if (space && lastWasSpace) continue
      text += space ? " " : value[i]
      part.push(p)
      offset.push(i)
      lastWasSpace = space
    }
  })
  return { text, part, offset }
}

export interface Match {
  start: number
  end: number // exclusive
  key: string
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Build one matcher for every saved key, longest first so a saved passage
 *  wins over the words inside it. Letters/digits must not touch the ends, so
 *  "art" doesn't match inside "start"; this also works for non-Latin text. */
export function buildMatcher(keys: string[]): RegExp | null {
  const list = [...new Set(keys.map(highlightKey).filter(Boolean))].sort((a, b) => b.length - a.length)
  if (!list.length) return null
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.map(escapeRegex).join("|")})(?![\\p{L}\\p{N}])`, "giu")
}

export function findMatches(text: string, matcher: RegExp): Match[] {
  const out: Match[] = []
  matcher.lastIndex = 0
  for (const m of text.matchAll(matcher)) {
    if (!m[0]) continue
    out.push({ start: m.index, end: m.index + m[0].length, key: m[0].toLowerCase() })
  }
  return out
}

export interface Segment {
  part: number
  start: number // offset in that part, inclusive
  end: number // exclusive
}

/** Split a match into one piece per text node it covers. */
export function segmentsFor(match: Match, joined: Joined, partLengths: number[]): Segment[] {
  const segs: Segment[] = []
  let i = match.start
  while (i < match.end) {
    const p = joined.part[i]
    const start = joined.offset[i]
    let j = i
    while (j + 1 < match.end && joined.part[j + 1] === p) j++
    segs.push({ part: p, start, end: Math.min(joined.offset[j] + 1, partLengths[p]) })
    i = j + 1
  }
  return segs
}
