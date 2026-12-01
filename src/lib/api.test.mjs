import assert from "node:assert/strict"
import { test } from "node:test"

import { fetchWordData, isEnglishSource, LookupError, translate } from "./api.ts"

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
const blocked = () => new Response("<html>Sorry...</html>", { status: 429 })

function mockFetch(handlers) {
  const calls = []
  globalThis.fetch = async (url) => {
    const u = new URL(url)
    calls.push(u.host + u.pathname)
    const handler = handlers.find(([match]) => (u.host + u.pathname).includes(match))
    return handler ? handler[1](u) : new Response("", { status: 404 })
  }
  return calls
}

test("uses Google's dictionary endpoint first", async () => {
  const calls = mockFetch([["translate_a/t", () => json([["مرحبًا", "en"]])]])
  assert.deepEqual(await translate("hello", "ar"), { text: "مرحبًا", detectedSource: "en" })
  assert.equal(calls.length, 1)
})

test("falls back to the gtx endpoint, then MyMemory, when Google rate-limits", async () => {
  mockFetch([
    ["translate_a/t", blocked],
    ["translate_a/single", () => json([[["Hola", "Hello"]], null, "en"])]
  ])
  assert.deepEqual(await translate("Hello", "es"), { text: "Hola", detectedSource: "en" })

  const calls = mockFetch([
    ["translate_a/t", blocked],
    ["translate_a/single", blocked],
    ["mymemory", (u) => {
      assert.equal(u.searchParams.get("langpair"), "autodetect|he")
      return json({ responseStatus: 200, responseData: { translatedText: "שלום", detectedLanguage: "en" } })
    }]
  ])
  assert.deepEqual(await translate("hello", "iw"), { text: "שלום", detectedSource: "en" })
  assert.equal(calls.length, 3)
})

test("throws a readable LookupError when every translator fails", async () => {
  mockFetch([
    ["translate_a/t", blocked],
    ["translate_a/single", blocked],
    ["mymemory", () => json({ responseStatus: 429, quotaFinished: true, responseDetails: "quota" })]
  ])
  const warn = console.warn
  console.warn = () => {}
  try {
    await assert.rejects(translate("hello", "ar"), (err) => {
      assert.ok(err instanceof LookupError)
      assert.match(err.message, /Try again in a minute/)
      return true
    })
  } finally {
    console.warn = warn
  }
})

test("English and unknown sources keep the English dictionary; other languages drop it", () => {
  for (const s of ["en", "en-GB", "EN", "", "auto"]) assert.equal(isEnglishSource(s), true, s)
  for (const s of ["es", "fr", "ar", "zh-CN", "iw"]) assert.equal(isEnglishSource(s), false, s)
})

const dictionary = [{ phonetic: "/pæn/", phonetics: [{ audio: "https://example.test/pan.mp3" }], meanings: [{ partOfSpeech: "noun", definitions: [{ definition: "A cooking vessel." }] }] }]

test("a foreign word gets no English pronunciation or definitions", async () => {
  mockFetch([
    ["translate_a/t", () => json([["bread", "es"]])],
    ["dictionaryapi", () => json(dictionary)]
  ])
  const data = await fetchWordData("pan", "en")
  assert.equal(data.translation, "bread")
  assert.equal(data.phonetic, "")
  assert.equal(data.audioUrl, "")
  assert.deepEqual(data.definitions, [])
})

test("an English word keeps its pronunciation and definitions", async () => {
  mockFetch([
    ["translate_a/t", () => json([["sartén", "en"]])],
    ["dictionaryapi", () => json(dictionary)]
  ])
  const data = await fetchWordData("pan", "es")
  assert.equal(data.phonetic, "/pæn/")
  assert.equal(data.definitions.length, 1)
})
