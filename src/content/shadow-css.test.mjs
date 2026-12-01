import assert from "node:assert/strict"
import { test } from "node:test"

import { remToPx } from "./shadow-css.ts"

test("rem sizes become fixed pixels inside the overlay", () => {
  assert.equal(remToPx(".h-8{height:2rem}"), ".h-8{height:32px}")
  assert.equal(remToPx(":host{--spacing:.25rem}"), ":host{--spacing:4px}")
  assert.equal(remToPx("a{margin:-0.375rem 1.5rem}"), "a{margin:-6px 24px}")
  assert.equal(remToPx(".text-xs{font-size:var(--text-xs)}"), ".text-xs{font-size:var(--text-xs)}")
})
