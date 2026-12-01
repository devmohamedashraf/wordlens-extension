import assert from "node:assert/strict"
import { test } from "node:test"

import { isPhraseSelection } from "./selection.ts"

test("two words use the translation card, even when the selection is short", () => {
  assert.equal(isPhraseSelection("data link"), true)
  assert.equal(isPhraseSelection("OSI model"), true)
  assert.equal(isPhraseSelection("network"), false)
  assert.equal(isPhraseSelection(" network "), false)
})

test("selectionKind separates words, short phrases and passages", async () => {
  const { selectionKind } = await import("./selection.ts")
  assert.equal(selectionKind("lunged"), "word")
  assert.equal(selectionKind("largely without trouble"), "phrase")
  assert.equal(selectionKind("one two three four five six"), "phrase")
  assert.equal(selectionKind("one two three four five six seven"), "passage")
  assert.equal(selectionKind("He left. She stayed"), "passage")
})

test("highlight styles never add padding and use the accent hue", async () => {
  const { highlightCss } = await import("./highlight-style.ts")
  for (const style of ["dotted", "underline", "marker", "highlighter"]) {
    const css = highlightCss("wl-highlight", style, 150, 0.12)
    assert.ok(css.includes(" 150 / "), `${style} uses the hue`)
    assert.ok(!/padding/.test(css), `${style} keeps text width`)
  }
  assert.match(highlightCss("wl-highlight", "marker", 277, 0.17), /box-shadow/)
})

test("shadow root gets Tailwind's @property initial values", async () => {
  const { shadowPropertyFallbacks } = await import("./shadow-css.ts")
  const css =
    '@property --tw-shadow{syntax:"*";inherits:false;initial-value:0 0 #0000}' +
    '@property --tw-shadow-color{syntax:"*";inherits:false}' +
    '@property --tw-border-style{syntax:"*";inherits:false;initial-value:solid}'
  const out = shadowPropertyFallbacks(css)
  assert.match(out, /^@layer properties\{\*,::before,::after,::backdrop\{/)
  assert.match(out, /--tw-shadow:0 0 #0000/)
  assert.match(out, /--tw-shadow-color:initial/)
  assert.match(out, /--tw-border-style:solid/)
  assert.equal(shadowPropertyFallbacks(".a{color:red}"), "")
})
