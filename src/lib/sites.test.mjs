import assert from "node:assert/strict"
import { test } from "node:test"

import {
  addSite,
  getSiteSettings,
  isSiteAllowed,
  normalizeSite,
  removeSite,
  setSiteMode
} from "./sites.ts"

const stored = {}
globalThis.chrome = {
  storage: {
    local: {
      async get(keys) {
        return Object.fromEntries(
          (Array.isArray(keys) ? keys : [keys])
            .filter((key) => key in stored)
            .map((key) => [key, stored[key]])
        )
      },
      async set(values) {
        Object.assign(stored, values)
      }
    }
  }
}

test("new installs run on all sites; legacy opt-in sites stay opt-in", async () => {
  assert.equal((await getSiteSettings()).mode, "all")
  assert.equal(await isSiteAllowed("example.com"), true)

  stored.allowedSites = ["localhost"]
  assert.equal((await getSiteSettings()).mode, "specific")
  assert.equal(await isSiteAllowed("localhost"), true)
  assert.equal(await isSiteAllowed("example.com"), false)
})

test("specific and excluded modes apply to subdomains without mixing lists", async () => {
  await addSite("allowedSites", "https://www.example.com/article")
  assert.deepEqual((await getSiteSettings()).allowedSites, ["localhost", "example.com"])
  assert.equal(await isSiteAllowed("docs.example.com"), true)

  await setSiteMode("except")
  await addSite("excludedSites", "news.example.org")
  assert.equal(await isSiteAllowed("news.example.org"), false)
  assert.equal(await isSiteAllowed("www.news.example.org"), false)
  assert.equal(await isSiteAllowed("example.com"), true)

  await removeSite("excludedSites", "news.example.org")
  assert.equal(await isSiteAllowed("news.example.org"), true)
  await setSiteMode("specific")
  assert.equal(await isSiteAllowed("docs.example.com"), true)
})

test("site input rejects non-web URLs and invalid hostnames", () => {
  assert.equal(normalizeSite("https://www.example.com/path"), "example.com")
  assert.equal(normalizeSite("chrome://extensions"), null)
  assert.equal(normalizeSite("not a site"), null)
})

test("setSiteEnabled toggles a site in every mode", async () => {
  const { setSiteEnabled } = await import("./sites.ts")
  for (const k of Object.keys(stored)) delete stored[k]

  await setSiteMode("all")
  await setSiteEnabled("news.example.com", false)
  assert.equal((await getSiteSettings()).mode, "except")
  assert.equal(await isSiteAllowed("news.example.com"), false)
  await setSiteEnabled("news.example.com", true)
  assert.equal(await isSiteAllowed("news.example.com"), true)

  await setSiteMode("specific")
  await addSite("allowedSites", "example.org")
  assert.equal(await isSiteAllowed("docs.example.org"), true)
  await setSiteEnabled("docs.example.org", false)
  assert.equal(await isSiteAllowed("docs.example.org"), false)
  await setSiteEnabled("docs.example.org", true)
  assert.equal(await isSiteAllowed("docs.example.org"), true)
})
