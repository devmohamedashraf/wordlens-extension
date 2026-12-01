import assert from "node:assert/strict"
import { test } from "node:test"

import { getSavedWords, removeSavedWord, saveWord } from "./store.ts"

const stored = {}
globalThis.chrome = {
  storage: {
    local: {
      async get(key) { return { [key]: stored[key] } },
      async set(values) { Object.assign(stored, values) }
    }
  }
}
globalThis.window = { location: { href: "https://example.com/article" } }
globalThis.document = { title: "An article" }

test("saving an existing word and language does not create duplicates", async () => {
  const word = {
    word: "Network",
    translation: "شبكة",
    definitions: [{ definition: "A connected group" }],
    phonetic: "",
    audioUrl: "",
    detectedSource: "en"
  }
  await saveWord(word, "ar", "A network connects people.")
  await saveWord({ ...word, word: "network" }, "ar", "Another sentence.")
  assert.equal((await getSavedWords()).length, 1)

  await saveWord({ ...word, translation: "red" }, "es", "A network connects people.")
  assert.equal((await getSavedWords()).length, 2)

  const arabic = (await getSavedWords()).find((entry) => entry.targetLang === "ar")
  await removeSavedWord(arabic.id)
  assert.deepEqual((await getSavedWords()).map((entry) => entry.targetLang), ["es"])
})
