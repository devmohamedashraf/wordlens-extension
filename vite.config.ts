import { crx } from "@crxjs/vite-plugin"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import manifest from "./manifest.json"

export default defineConfig({
  plugins: [react(), tailwindcss(), crx({ manifest })],
  build: {
    // offscreen.html isn't a static manifest key crxjs auto-detects (it's
    // only referenced at runtime via chrome.offscreen.createDocument), so it
    // needs to be added as an explicit build entry.
    rollupOptions: {
      input: { offscreen: "offscreen.html" },
      // Stable file names (no content hash). Chrome keeps an unpacked
      // extension's content-script loader in memory until you reload the
      // extension; with hashed names every rebuild deleted the file that
      // cached loader imports, and pages logged "Unsafe attempt to load URL
      // chrome-extension://…/assets/index.tsx-<hash>.js".
      output: {
        entryFileNames: "assets/[name].js",
        chunkFileNames: "assets/[name].js",
        assetFileNames: "assets/[name][extname]"
      }
    }
  }
})
