// Content scripts can't open extension pages directly (the page treats a
// chrome-extension:// URL as a blocked resource), so ask the background
// service worker to open the dashboard in a new tab.
export interface OpenDashboardMessage {
  type: "wl-open-dashboard"
  page: "overview" | "words" | "settings"
}

export function openDashboard(page: OpenDashboardMessage["page"] = "words") {
  const message: OpenDashboardMessage = { type: "wl-open-dashboard", page }
  chrome.runtime.sendMessage(message).catch(() => {})
}
