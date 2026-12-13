import assert from "node:assert/strict"
import { test } from "node:test"

import { isInTargetLanguage } from "./languages.ts"

test("Arabic text is already in Arabic", () => {
  assert.equal(isInTargetLanguage("مرحبا", "ar"), true)
  assert.equal(isInTargetLanguage("السلام عليكم ورحمة الله وبركاته.", "ar"), true)
  // With diacritics, digits and punctuation.
  assert.equal(isInTargetLanguage("كَتَبَ الطالبُ ٣ رسائل!", "ar"), true)
  // Mostly Arabic, with a handle and a hashtag.
  assert.equal(isInTargetLanguage("شكرا جزيلا على هذا المقال الرائع جدا @ali #AI", "ar"), true)
  // Brand names in Latin letters, a long @handle, a link.
  assert.equal(isInTargetLanguage("أطلقت شركة Apple هاتف iPhone الجديد", "ar"), true)
  assert.equal(isInTargetLanguage("شكرا @mohamed_ashraf", "ar"), true)
  assert.equal(isInTargetLanguage("اقرأ المقال https://example.com/some-long-article-path", "ar"), true)
  // Gulf and Iraqi Arabic write چ and گ.
  assert.equal(isInTargetLanguage("شلونك؟ چان زين لو جيت وياي", "ar"), true)
  assert.equal(isInTargetLanguage("گاعد أشتغل هسه، ما عندي وكت", "ar"), true)
})

test("other text still gets the toolbar with an Arabic target", () => {
  assert.equal(isInTargetLanguage("hello", "ar"), false)
  assert.equal(isInTargetLanguage("The word مرحبا means hello in Arabic", "ar"), false)
  assert.equal(isInTargetLanguage("2024", "ar"), false)
  assert.equal(isInTargetLanguage("", "ar"), false)
  // Persian and Urdu share the script but aren't Arabic.
  assert.equal(isInTargetLanguage("من کتاب را خواندم", "ar"), false)
  assert.equal(isInTargetLanguage("یہ ایک کتاب ہے", "ar"), false)
})

test("Persian target: Persian skips, Arabic doesn't", () => {
  assert.equal(isInTargetLanguage("من کتاب را خواندم", "fa"), true)
  assert.equal(isInTargetLanguage("هذه مدرسة كبيرة", "fa"), false)
})

test("other scripts", () => {
  assert.equal(isInTargetLanguage("Привет, как дела?", "ru"), true)
  assert.equal(isInTargetLanguage("Привіт, як справи?", "ru"), false) // Ukrainian
  assert.equal(isInTargetLanguage("Привіт, як справи?", "uk"), true)
  assert.equal(isInTargetLanguage("你好世界", "zh-CN"), true)
  assert.equal(isInTargetLanguage("こんにちは世界", "zh-CN"), false)
  assert.equal(isInTargetLanguage("こんにちは世界", "ja"), true)
  assert.equal(isInTargetLanguage("世界", "ja"), false) // could be Chinese
  assert.equal(isInTargetLanguage("안녕하세요", "ko"), true)
  assert.equal(isInTargetLanguage("שלום עולם", "iw"), true)
  assert.equal(isInTargetLanguage("नमस्ते दुनिया", "hi"), true)
  assert.equal(isInTargetLanguage("Καλημέρα", "el"), true)
})

test("Latin-script targets never skip", () => {
  assert.equal(isInTargetLanguage("hola amigo", "es"), false)
  assert.equal(isInTargetLanguage("hello world", "en"), false)
  assert.equal(isInTargetLanguage("merhaba", "tr"), false)
  assert.equal(isInTargetLanguage("مرحبا", "es"), false)
})
