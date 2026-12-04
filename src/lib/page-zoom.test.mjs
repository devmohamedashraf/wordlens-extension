import assert from "node:assert/strict"
import { test } from "node:test"

import { overlayScale } from "./page-zoom.ts"

// What the reader sees: the page's zoom times the overlay's own.
const onScreen = (zoom) => +(zoom * overlayScale({ zoom })).toFixed(2)

test("the overlay follows browser zoom at half the rate", () => {
  assert.equal(overlayScale({ zoom: 1 }), 1)
  assert.equal(onScreen(1.25), 1.12)
  assert.equal(onScreen(1.5), 1.22)
  assert.equal(onScreen(2), 1.41)
  assert.equal(onScreen(0.8), 0.89)
  assert.equal(overlayScale({ zoom: 0 }), 1)
  assert.equal(overlayScale({ zoom: Number.NaN }), 1)
})
