// The sidebar rail expands on hover or keyboard focus and collapses again
// When both leave. The pin holds it at the expanded width with neither, so it
// Becomes part of the layout instead of an overlay. One app-wide preference,
// So it lives under its own key, like the filter commit mode.
const sidebarPinStorageKey = "noteharbor.sidebarPinned",
  // A missing, invalid or unreadable value resolves to unpinned, which keeps
  // Today's hover and focus behaviour.
  loadSidebarPinned = function loadSidebarPinned(): boolean {
    if (typeof window === "undefined") {
      return false;
    }

    try {
      return window.localStorage.getItem(sidebarPinStorageKey) === "true";
    } catch {
      return false;
    }
  },
  // A storage failure leaves the in-memory state in charge; it never blocks the
  // Toggle.
  saveSidebarPinned = function saveSidebarPinned(pinned: boolean): void {
    if (typeof window === "undefined") {
      return;
    }

    try {
      let value;
      if (pinned) {
        value = "true";
      } else {
        value = "false";
      }
      window.localStorage.setItem(sidebarPinStorageKey, value);
    } catch {
      // The pin is already set in memory; there is nothing else to do.
    }
  },
  sidebarPinModule = {
    loadSidebarPinned,
    saveSidebarPinned,
    sidebarPinStorageKey,
  };

export default sidebarPinModule;
