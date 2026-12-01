import assert from "node:assert/strict"
import { test } from "node:test"

import { getTooltipTop } from "./placement.ts"

test("tooltip opens below when there is room", () => {
  assert.equal(getTooltipTop({ height: 200, tipY: 210, topY: 180, scrollY: 0, viewportHeight: 800 }), 210)
})

test("tooltip opens above a selection near the bottom", () => {
  assert.equal(getTooltipTop({ height: 350, tipY: 710, topY: 670, scrollY: 0, viewportHeight: 800 }), 312)
})

test("long tooltip stays within a short viewport", () => {
  assert.equal(getTooltipTop({ height: 480, tipY: 440, topY: 260, scrollY: 100, viewportHeight: 520 }), 128)
})
