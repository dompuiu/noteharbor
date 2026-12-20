// Single seam for full-page navigation (post-import and post-clear redirects).
// Tests mock this module instead of redefining window.location, which shared
// Test environments forbid. A future shell (e.g. Tauri) can also intercept
// Here instead of letting every screen hard-navigate the WebView.
const assignLocation = function assignLocation(url: string): void {
  window.location.assign(url);
};

export default assignLocation;
