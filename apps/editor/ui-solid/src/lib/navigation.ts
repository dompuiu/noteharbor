// Single seam for full-page navigation (post-import and post-clear
// Redirects). Tests mock this module instead of redefining window.location.
const assignLocation = function assignLocation(url: string): void {
  location.assign(url);
};

export default assignLocation;
