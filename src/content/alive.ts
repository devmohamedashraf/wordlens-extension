// When wordlens is reloaded or updated, the copy of this script already
// running in open tabs loses its link to the extension: every chrome.* call
// then throws "Extension context invalidated". The script checks this before
// doing anything, and switches itself off quietly once it is cut off; the
// tab picks up the new version the next time the page loads.
export function extensionAlive(): boolean {
  try {
    return !!chrome.runtime?.id
  } catch {
    return false
  }
}
