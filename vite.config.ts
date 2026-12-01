import { crx, type CrxPlugin } from "@crxjs/vite-plugin"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { build, defineConfig, type Rollup } from "vite"

import manifest from "./manifest.json"

const CONTENT_ENTRY = "src/content/index.tsx"
const CONTENT_OUT = "assets/content.js"

// Production builds ship the content script as one classic (IIFE) file.
//
// By default crxjs emits a tiny loader that does
//   import(chrome.runtime.getURL("assets/index.tsx.js"))
// and lists that module under web_accessible_resources. Whenever the page
// can't fetch it (the extension is being reloaded or updated, Chrome is still
// starting up and restoring tabs, the tab outlived a previous install), Chrome
// logs "Unsafe attempt to load URL chrome-extension://…/assets/index.tsx.js
// from frame with URL …" and the extension never starts on that page.
// A self-contained script needs no second fetch, so that can't happen, and the
// extension no longer exposes any of its files to web pages.
function contentScriptIife(): CrxPlugin {
  return {
    name: "wordlens:content-script-iife",
    apply: "build",
    enforce: "post",
    // crxjs calls this on every plugin while it writes manifest.json.
    async renderCrxManifest(builtManifest) {
      const result = (await build({
        configFile: false,
        logLevel: "warn",
        plugins: [react(), tailwindcss()],
        define: { "process.env.NODE_ENV": JSON.stringify("production") },
        build: {
          write: false,
          copyPublicDir: false,
          lib: {
            entry: CONTENT_ENTRY,
            formats: ["iife"],
            name: "wordlens",
            fileName: () => CONTENT_OUT
          }
        }
      })) as Rollup.RollupOutput[]

      for (const file of result[0].output) {
        if (file.type === "chunk") {
          this.emitFile({ type: "asset", fileName: file.fileName, source: file.code })
        }
      }

      builtManifest.content_scripts = manifest.content_scripts.map((cs) => ({
        ...cs,
        js: [CONTENT_OUT]
      }))
      return builtManifest
    }
  }
}

export default defineConfig(({ command }) => {
  const isBuild = command === "build"
  // In `pnpm dev` crxjs keeps handling the content script (for hot reload);
  // in builds it's left out here and contentScriptIife() adds it instead.
  const crxManifest = isBuild ? { ...manifest, content_scripts: [] } : manifest

  return {
    plugins: [react(), tailwindcss(), crx({ manifest: crxManifest }), contentScriptIife()],
    build: {
      // offscreen.html isn't a static manifest key crxjs auto-detects (it's
      // only referenced at runtime via chrome.offscreen.createDocument), so it
      // needs to be added as an explicit build entry.
      rollupOptions: {
        input: { offscreen: "offscreen.html" },
        // Stable file names (no content hash), so a rebuild never deletes a
        // file an already-loaded copy of the extension still points at.
        output: {
          entryFileNames: "assets/[name].js",
          chunkFileNames: "assets/[name].js",
          assetFileNames: "assets/[name][extname]"
        }
      }
    }
  }
})
