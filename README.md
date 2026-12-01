<div align="center">
  <img src="assets/icon.svg" alt="" width="112">
  <h1>wordlens</h1>
  <p>
    Translate words, phrases and passages as you read, in 134 languages.<br>
    Free, open source, no account.
  </p>
  <p>
    <a href="../../releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/devmohamedashraf/wordlens-extension?style=flat-square&color=4a4fc4&label=release"></a>
    <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/devmohamedashraf/wordlens-extension?style=flat-square&color=4a4fc4"></a>
    <img alt="134 languages" src="https://img.shields.io/badge/languages-134-4a4fc4?style=flat-square">
    <img alt="Chrome, Edge and Brave" src="https://img.shields.io/badge/Chrome%20%C2%B7%20Edge%20%C2%B7%20Brave-supported-4a4fc4?style=flat-square">
  </p>
  <p>
    <a href="../../releases/latest"><strong>Download</strong></a> &nbsp;·&nbsp;
    <a href="#features"><strong>Features</strong></a> &nbsp;·&nbsp;
    <a href="CONTRIBUTING.md"><strong>Contributing</strong></a>
  </p>
  <a href="https://ko-fi.com/devmohamedashraf"><picture><source media="(prefers-color-scheme: dark)" srcset="https://storage.ko-fi.com/cdn/brandasset/v2/support_me_on_kofi_beige.png"><img alt="Support me on Ko-fi" src="https://storage.ko-fi.com/cdn/brandasset/v2/support_me_on_kofi_dark.png" height="44"></picture></a>
</div>
<br>

A browser extension for reading real pages in the language you're learning. Select a word, a phrase or a whole paragraph and see it in your own language right where you're reading. Save what you want to keep, and it's waiting in your Library.

![wordlens: read in any language, keep every word](docs/social-preview.png)

## Features

- **Words, phrases and passages.** Select any text on any page. A small toolbar offers Translate, Save, Listen and more; or choose a single button, an instant peek, or opening the card straight away.
- **134 languages.** Read in any language; translate into any other. Switch the target language on the card itself, with your recent choices on top.
- **Right-to-left aware.** Arabic, Hebrew, Persian and Urdu text runs right to left, while the extension's own interface stays the same on every site.
- **Pronunciation and definitions** for English words ([dictionaryapi.dev](https://dictionaryapi.dev), with [Datamuse](https://www.datamuse.com/api/) as a fallback), plus audio for any text.
- **A Library of what you save.** Search it, filter by words, phrases and passages, export it as a file and import it in another browser.
- **Saved words stay marked on pages** (dotted, underlined, marker or highlighter) and open their card when you click them.
- **Yours to set up.** Light and dark themes, seven accent colours, and per-site switching (all sites, only some, or all except some).
- **Private by default.** Only the text you select is sent to the translation and dictionary services. Saved words and settings stay in your browser.

### Translate as you read

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/feature-translate-dark.png">
  <img alt="The wordlens toolbar and translation cards for a Spanish word and a French sentence" src="docs/screenshots/feature-translate.png">
</picture>

### Keep it in your Library

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/feature-library-dark.png">
  <img alt="The wordlens Library with saved words in several languages, and the popup" src="docs/screenshots/feature-library.png">
</picture>

More screenshots of each part, in light and dark, are in [`docs/screenshots`](docs/screenshots).

## Install

wordlens isn't on the Chrome Web Store yet. Until it is:

1. Download `wordlens-<version>.zip` from the [latest release](../../releases/latest) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and pick the unzipped folder.

## Tech stack

- React 19 + Vite (`@crxjs/vite-plugin` for Manifest V3)
- Tailwind CSS 4
- Chrome Extension Manifest V3: content script (in a shadow root), background service worker, offscreen document for audio

## Development

```bash
pnpm install
pnpm dev          # dev build with hot reload in dist/
pnpm build        # production build in dist/
pnpm typecheck    # tsc --noEmit
pnpm test         # unit tests
pnpm package      # build, then zip dist/ as wordlens-<version>.zip
```

Load `dist/` as an unpacked extension from your browser's extensions page.

## Browsers

wordlens runs in Chrome and in the browsers built on it: Microsoft Edge, Brave, Opera, Vivaldi and Arc. Load `dist/` the same way from each browser's own extensions page (`edge://extensions`, `brave://extensions`, …). Firefox and Safari are not supported: the extension plays audio through an offscreen document (`chrome.offscreen`) and runs its background as a module service worker, which they don't offer in the same form.

## Project structure

- `src/content`: the content script that detects selections and draws the toolbar and card on pages
- `src/components`: the card, toolbar and pickers
- `src/dashboard`: the Library and Settings page
- `src/popup`: the toolbar popup
- `src/background`: the service worker (lookups, audio)
- `src/lib`: translation and dictionary clients, storage, languages

## Releasing

Bump `version` in `manifest.json`, commit, then push a tag that matches it:

```bash
git tag v1.0.1 && git push origin v1.0.1
```

The Release workflow builds the extension and publishes a GitHub release with the zip attached.

## Contributing

Bug reports, ideas and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up, where things live and a few good first issues.

## Support

wordlens is free and has no account or subscription. If it helps you learn, you can buy me a coffee on [Ko-fi](https://ko-fi.com/devmohamedashraf).

## License

[MIT](LICENSE) © Mohamed Ashraf
