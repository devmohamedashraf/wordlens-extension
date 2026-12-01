export type SiteMode = "all" | "specific" | "except"
export type SiteList = "allowedSites" | "excludedSites"

export interface SiteSettings {
  mode: SiteMode
  allowedSites: string[]
  excludedSites: string[]
}

// A site entry is a hostname, not a full URL. Pasted URLs and www. variants
// resolve to the same entry; a domain also covers its subdomains.
export function normalizeSite(value: string): string | null {
  try {
    const input = value.trim()
    if (!input) return null
    const url = new URL(/^[a-z]+:\/\//i.test(input) ? input : `https://${input}`)
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null
    const hostname = url.hostname.toLowerCase().replace(/\.$/, "").replace(/^www\./, "")
    if (!hostname || !/^[a-z0-9.-]+$/.test(hostname) || hostname.includes("..")) return null
    return hostname
  } catch {
    return null
  }
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const stored = await chrome.storage.local.get(["siteMode", "allowedSites", "excludedSites"])
  const allowedSites = Array.isArray(stored.allowedSites) ? stored.allowedSites as string[] : []
  const excludedSites = Array.isArray(stored.excludedSites) ? stored.excludedSites as string[] : []
  // Keep existing installations' opt-in list; new installs start on all sites.
  const legacyMode = Array.isArray(stored.allowedSites) ? "specific" : "all"
  const mode: SiteMode = typeof stored.siteMode === "string" && ["all", "specific", "except"].includes(stored.siteMode)
    ? stored.siteMode as SiteMode
    : legacyMode
  return { mode, allowedSites, excludedSites }
}

export async function setSiteMode(mode: SiteMode): Promise<void> {
  await chrome.storage.local.set({ siteMode: mode })
}

export async function addSite(list: SiteList, value: string): Promise<void> {
  const host = normalizeSite(value)
  if (!host) return
  const stored = await chrome.storage.local.get(list)
  const sites = Array.isArray(stored[list]) ? stored[list] as string[] : []
  if (!sites.includes(host)) await chrome.storage.local.set({ [list]: [...sites, host] })
}

export async function removeSite(list: SiteList, value: string): Promise<void> {
  const stored = await chrome.storage.local.get(list)
  const sites = Array.isArray(stored[list]) ? stored[list] as string[] : []
  await chrome.storage.local.set({ [list]: sites.filter((site) => site !== value) })
}

function matches(hostname: string, sites: string[]): boolean {
  const host = normalizeSite(hostname)
  return !!host && sites.some((site) => host === site || host.endsWith(`.${site}`))
}

export async function isSiteAllowed(hostname: string): Promise<boolean> {
  const settings = await getSiteSettings()
  if (settings.mode === "all") return true
  if (settings.mode === "specific") return matches(hostname, settings.allowedSites)
  return !matches(hostname, settings.excludedSites)
}

// The site entry that currently decides `hostname` in the active list
// (the host itself or a parent domain), so a switch can name what it changes.
export function matchingSites(hostname: string, sites: string[]): string[] {
  const host = normalizeSite(hostname)
  return host ? sites.filter((site) => host === site || host.endsWith(`.${site}`)) : []
}

// Turn wordlens on or off for one site from wherever the user is, keeping the
// chosen mode where possible. "All sites" has no per-site list, so turning a
// site off there switches to "all except" with that site excluded.
export async function setSiteEnabled(hostname: string, enabled: boolean): Promise<void> {
  const host = normalizeSite(hostname)
  if (!host) return
  const settings = await getSiteSettings()
  if (settings.mode === "all") {
    if (enabled) return
    await setSiteMode("except")
    await addSite("excludedSites", host)
  } else if (settings.mode === "specific") {
    if (enabled) await addSite("allowedSites", host)
    else await chrome.storage.local.set({
      allowedSites: settings.allowedSites.filter((s) => !matchingSites(host, [s]).length)
    })
  } else {
    if (enabled) await chrome.storage.local.set({
      excludedSites: settings.excludedSites.filter((s) => !matchingSites(host, [s]).length)
    })
    else await addSite("excludedSites", host)
  }
}
