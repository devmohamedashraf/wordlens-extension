// Two lists live here:
//  - LANGUAGES: a short, curated set (with native names) for the in-page
//    translation picker, where space is tight.
//  - ALL_LANGUAGES: the full Google Translate set, used by the dashboard's
//    "primary language" setting. Source language is always auto-detected.
export interface Language {
  id: string
  label: string
  native: string
}

export const LANGUAGES: Language[] = [
  { id: "ar", label: "Arabic", native: "العربية" },
  { id: "es", label: "Spanish", native: "Español" },
  { id: "fr", label: "French", native: "Français" },
  { id: "de", label: "German", native: "Deutsch" },
  { id: "zh-CN", label: "Chinese", native: "中文" },
  { id: "ja", label: "Japanese", native: "日本語" },
  { id: "ko", label: "Korean", native: "한국어" },
  { id: "tr", label: "Turkish", native: "Türkçe" },
  { id: "ru", label: "Russian", native: "Русский" },
  { id: "pt", label: "Portuguese", native: "Português" },
  { id: "hi", label: "Hindi", native: "हिन्दी" },
  { id: "it", label: "Italian", native: "Italiano" }
]

export const ALL_LANGUAGES: { id: string; label: string }[] = [
  { id: "af", label: "Afrikaans" },
  { id: "sq", label: "Albanian" },
  { id: "am", label: "Amharic" },
  { id: "ar", label: "Arabic" },
  { id: "hy", label: "Armenian" },
  { id: "as", label: "Assamese" },
  { id: "ay", label: "Aymara" },
  { id: "az", label: "Azerbaijani" },
  { id: "bm", label: "Bambara" },
  { id: "eu", label: "Basque" },
  { id: "be", label: "Belarusian" },
  { id: "bn", label: "Bengali" },
  { id: "bho", label: "Bhojpuri" },
  { id: "bs", label: "Bosnian" },
  { id: "bg", label: "Bulgarian" },
  { id: "ca", label: "Catalan" },
  { id: "ceb", label: "Cebuano" },
  { id: "ny", label: "Chichewa" },
  { id: "zh-CN", label: "Chinese (Simplified)" },
  { id: "zh-TW", label: "Chinese (Traditional)" },
  { id: "co", label: "Corsican" },
  { id: "hr", label: "Croatian" },
  { id: "cs", label: "Czech" },
  { id: "da", label: "Danish" },
  { id: "dv", label: "Dhivehi" },
  { id: "doi", label: "Dogri" },
  { id: "nl", label: "Dutch" },
  { id: "en", label: "English" },
  { id: "eo", label: "Esperanto" },
  { id: "et", label: "Estonian" },
  { id: "ee", label: "Ewe" },
  { id: "tl", label: "Filipino" },
  { id: "fi", label: "Finnish" },
  { id: "fr", label: "French" },
  { id: "fy", label: "Frisian" },
  { id: "gl", label: "Galician" },
  { id: "ka", label: "Georgian" },
  { id: "de", label: "German" },
  { id: "el", label: "Greek" },
  { id: "gn", label: "Guarani" },
  { id: "gu", label: "Gujarati" },
  { id: "ht", label: "Haitian Creole" },
  { id: "ha", label: "Hausa" },
  { id: "haw", label: "Hawaiian" },
  { id: "iw", label: "Hebrew" },
  { id: "hi", label: "Hindi" },
  { id: "hmn", label: "Hmong" },
  { id: "hu", label: "Hungarian" },
  { id: "is", label: "Icelandic" },
  { id: "ig", label: "Igbo" },
  { id: "ilo", label: "Ilocano" },
  { id: "id", label: "Indonesian" },
  { id: "ga", label: "Irish" },
  { id: "it", label: "Italian" },
  { id: "ja", label: "Japanese" },
  { id: "jw", label: "Javanese" },
  { id: "kn", label: "Kannada" },
  { id: "kk", label: "Kazakh" },
  { id: "km", label: "Khmer" },
  { id: "rw", label: "Kinyarwanda" },
  { id: "gom", label: "Konkani" },
  { id: "ko", label: "Korean" },
  { id: "kri", label: "Krio" },
  { id: "ku", label: "Kurdish (Kurmanji)" },
  { id: "ckb", label: "Kurdish (Sorani)" },
  { id: "ky", label: "Kyrgyz" },
  { id: "lo", label: "Lao" },
  { id: "la", label: "Latin" },
  { id: "lv", label: "Latvian" },
  { id: "ln", label: "Lingala" },
  { id: "lt", label: "Lithuanian" },
  { id: "lg", label: "Luganda" },
  { id: "lb", label: "Luxembourgish" },
  { id: "mk", label: "Macedonian" },
  { id: "mai", label: "Maithili" },
  { id: "mg", label: "Malagasy" },
  { id: "ms", label: "Malay" },
  { id: "ml", label: "Malayalam" },
  { id: "mt", label: "Maltese" },
  { id: "mi", label: "Maori" },
  { id: "mr", label: "Marathi" },
  { id: "mni-Mtei", label: "Meiteilon (Manipuri)" },
  { id: "lus", label: "Mizo" },
  { id: "mn", label: "Mongolian" },
  { id: "my", label: "Myanmar (Burmese)" },
  { id: "ne", label: "Nepali" },
  { id: "no", label: "Norwegian" },
  { id: "or", label: "Odia (Oriya)" },
  { id: "om", label: "Oromo" },
  { id: "ps", label: "Pashto" },
  { id: "fa", label: "Persian" },
  { id: "pl", label: "Polish" },
  { id: "pt", label: "Portuguese" },
  { id: "pa", label: "Punjabi" },
  { id: "qu", label: "Quechua" },
  { id: "ro", label: "Romanian" },
  { id: "ru", label: "Russian" },
  { id: "sm", label: "Samoan" },
  { id: "sa", label: "Sanskrit" },
  { id: "gd", label: "Scots Gaelic" },
  { id: "nso", label: "Sepedi" },
  { id: "sr", label: "Serbian" },
  { id: "st", label: "Sesotho" },
  { id: "sn", label: "Shona" },
  { id: "sd", label: "Sindhi" },
  { id: "si", label: "Sinhala" },
  { id: "sk", label: "Slovak" },
  { id: "sl", label: "Slovenian" },
  { id: "so", label: "Somali" },
  { id: "es", label: "Spanish" },
  { id: "su", label: "Sundanese" },
  { id: "sw", label: "Swahili" },
  { id: "sv", label: "Swedish" },
  { id: "tg", label: "Tajik" },
  { id: "ta", label: "Tamil" },
  { id: "tt", label: "Tatar" },
  { id: "te", label: "Telugu" },
  { id: "th", label: "Thai" },
  { id: "ti", label: "Tigrinya" },
  { id: "ts", label: "Tsonga" },
  { id: "tr", label: "Turkish" },
  { id: "tk", label: "Turkmen" },
  { id: "ak", label: "Twi" },
  { id: "uk", label: "Ukrainian" },
  { id: "ur", label: "Urdu" },
  { id: "ug", label: "Uyghur" },
  { id: "uz", label: "Uzbek" },
  { id: "vi", label: "Vietnamese" },
  { id: "cy", label: "Welsh" },
  { id: "xh", label: "Xhosa" },
  { id: "yi", label: "Yiddish" },
  { id: "yo", label: "Yoruba" },
  { id: "zu", label: "Zulu" }
]

// Resolve a language code to a readable label, checking both lists.
export function languageLabel(id: string): string {
  return (
    ALL_LANGUAGES.find((l) => l.id === id)?.label ||
    LANGUAGES.find((l) => l.id === id)?.label ||
    id.toUpperCase()
  )
}

const RTL_LANGUAGES = new Set([
  "ar", "fa", "fa-AF", "he", "iw", "ur", "ps", "sd", "ug", "yi", "ckb", "dv"
])

export function isRtlLanguage(lang: string): boolean {
  return RTL_LANGUAGES.has(lang)
}

// Direction of text whose language we don't know (the words picked on a
// page), from its first strong character: Hebrew, Arabic, Syriac, Thaana,
// N'Ko and their presentation forms run right to left, any letter else left
// to right. Used instead of dir="auto", which Chrome doesn't resolve reliably
// inside the content script's shadow root.
const STRONG = /[֐-ࣿיִ-﷿ﹰ-﻿]|\p{L}/u
const RTL_CHAR = /[֐-ࣿיִ-﷿ﹰ-﻿]/

export function textDir(text: string): "rtl" | "ltr" {
  const m = STRONG.exec(text)
  return m && RTL_CHAR.test(m[0]) ? "rtl" : "ltr"
}
