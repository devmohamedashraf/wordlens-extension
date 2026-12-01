# Contributing to wordlens

Thanks for wanting to help. wordlens is a small, free extension built by one person, so every bug report, fix and idea makes a real difference. You don't need to be an expert: reading a page and telling me what felt wrong is already a contribution.

Be kind and patient with everyone here. Disagree with ideas, not people.

## Ways to help

- **Report a bug.** Open an issue with the *Bug report* form. The page address, what you selected and a screenshot help most.
- **Suggest an idea.** Use the *Feature request* form and say what you were trying to read or learn, not only what to build.
- **Try it in your language.** Tell me where translations, right-to-left text (Arabic, Hebrew, Persian, Urdu) or pronunciation go wrong.
- **Fix something.** Pick an issue, say you're on it, and open a pull request.
- **Spread the word.** Star the repo and show it to someone learning a language.

### Good places to start

- Pronunciation: the card looks up English pronunciation for every word, so non-English words show a wrong one. It should use the page's language or hide it.
- Update the README's feature list to match the current extension.
- More tests for the content script (`src/content/*.test.mjs`).
- Right-to-left checks on more real sites.

## Setting up

You need Node 20+ and [pnpm](https://pnpm.io).

```bash
git clone https://github.com/devmohamedashraf/wordlens-extension.git
cd wordlens-extension
pnpm install
pnpm dev        # a dev build with hot reload in dist/
```

Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`), turn on **Developer mode**, choose **Load unpacked** and pick the `dist/` folder. After code changes, reload the extension and refresh the page you're testing on.

`pnpm build` makes the production build.

## Where things live

| Folder | What it holds |
| --- | --- |
| `src/content` | the content script: selection, the toolbar and card on pages (runs inside a shadow root) |
| `src/components` | the card, toolbar and pickers (React + Tailwind) |
| `src/dashboard` | the Library and Settings page |
| `src/popup` | the toolbar popup |
| `src/background` | the service worker (lookups, audio) |
| `src/lib` | translation and dictionary clients, storage, languages |

## Before you open a pull request

1. Make one focused change. Smaller pull requests get reviewed faster.
2. Run the checks:
   ```bash
   npx tsc --noEmit
   node --test src/content/*.test.mjs
   pnpm build
   ```
3. Try it on a real page, in light and dark mode. If you touched the card or toolbar, also try a right-to-left page.
4. For visual changes, add a before and after screenshot to the pull request.
5. Fill in the pull request template.

### Things to keep in mind

- The extension's own interface is always left to right. Only translated or selected text in a right-to-left language runs right to left (`textDir()` in `src/lib/languages.ts`).
- Page styles must never leak in. Everything the content script draws lives in a shadow root.
- Keep the code plain and small. No new dependency unless it clearly earns its place.
- Words and text the user selects are sent to translation services, and nothing else is. Don't add tracking, analytics or accounts.

## Questions

Open an issue, or start a discussion if it's enabled. And if wordlens helps you, you can [buy me a coffee](https://ko-fi.com/devmohamedashraf).
