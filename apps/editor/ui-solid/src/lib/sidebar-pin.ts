// The sidebar rail expands on hover or keyboard focus and collapses again
// When both leave. The pin holds it at the expanded width with neither, so it
// Becomes part of the layout instead of an overlay. One app-wide preference,
// So it lives under its own key, like the filter commit mode.
const sidebarPinStorageKey = "noteharbor.sidebarPinned",
  // A missing, invalid or unreadable value resolves to unpinned, which keeps
  // Today's hover and focus behaviour.
  isSidebarPinned = function isSidebarPinned(): boolean {
    if (typeof window === "undefined") {
      return false;
    }

    try {
      const storedValue = localStorage.getItem(sidebarPinStorageKey);
      return storedValue === "true";
    } catch {
      return false;
    }
  },
  // A storage failure leaves the in-memory state in charge; it never blocks the
  // Toggle.
  saveSidebarPinned = function saveSidebarPinned(isPinned: boolean): void {
    if (typeof window === "undefined") {
      return;
    }

    try {
      localStorage.setItem(sidebarPinStorageKey, String(isPinned));
    } catch {
      // The pin is already set in memory; there is nothing else to do.
    }
  },
  sidebarPinModule = {
    loadSidebarPinned: isSidebarPinned,
    saveSidebarPinned,
    sidebarPinStorageKey,
  };

export default sidebarPinModule;
