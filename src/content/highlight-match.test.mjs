import assert from "node:assert/strict"
import { test } from "node:test"

import { buildMatcher, findMatches, highlightKey, joinParts, segmentsFor } from "./highlight-match.ts"

test("phrases are found across inline tags and whitespace", () => {
  const parts = ["She brought Kilko with her every day, ", "largely", "  without\n trouble."]
  const joined = joinParts(parts)
  assert.equal(joined.text, "She brought Kilko with her every day, largely without trouble.")
  const matches = findMatches(joined.text, buildMatcher(["largely without trouble"]))
  assert.equal(matches.length, 1)
  const segs = segmentsFor(matches[0], joined, parts.map((p) => p.length))
  assert.deepEqual(segs.map((s) => parts[s.part].slice(s.start, s.end)), ["largely", "  without\n trouble"])
})

test("a saved passage wins over the words inside it", () => {
  const text = "The dog lunged at Kilko. Later, the dog lunged again."
  const matcher = buildMatcher(["lunged", "The dog lunged at Kilko."])
  const keys = findMatches(text, matcher).map((m) => m.key)
  assert.deepEqual(keys, ["the dog lunged at kilko.", "lunged"])
})

test("words don't match inside other words, in any script", () => {
  assert.equal(findMatches("start the art", buildMatcher(["art"])).length, 1)
  assert.equal(findMatches("كتاب الكتاب", buildMatcher(["كتاب"])).length, 1)
  assert.equal(highlightKey("  Largely\n Without  "), "largely without")
  assert.equal(buildMatcher([]), null)
})
