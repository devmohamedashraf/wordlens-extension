import assert from "node:assert/strict"
import { test } from "node:test"

import { counterZoom, remToPx } from "./shadow-css.ts"

test("rem sizes become fixed pixels inside the overlay", () => {
  assert.equal(remToPx(".h-8{height:2rem}"), ".h-8{height:32px}")
  assert.equal(remToPx(":host{--spacing:.25rem}"), ":host{--spacing:4px}")
  assert.equal(remToPx("a{margin:-0.375rem 1.5rem}"), "a{margin:-6px 24px}")
  assert.equal(remToPx(".text-xs{font-size:var(--text-xs)}"), ".text-xs{font-size:var(--text-xs)}")
})

test("the host cancels any zoom the page sets on <html> or <body>", () => {
  assert.equal(counterZoom(["normal", "1"]), "1")
  assert.equal(counterZoom([]), "1")
  assert.equal(counterZoom(["0.8", "1"]), "1.25")
  assert.equal(counterZoom(["1", "125%"]), "0.8")
  assert.equal(counterZoom(["2", "0.5"]), "1")
  assert.equal(counterZoom(["0.9"]), "1.111111")
})
