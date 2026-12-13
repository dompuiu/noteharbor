import { useState } from "react";
import { loadSidebarPinned, saveSidebarPinned } from "./sidebarPin";

// The pin holds the rail open with neither hover nor focus, so it becomes part
// of the layout instead of an overlay. It survives reload through localStorage
// and loading it never focuses the toggle.
export function useSidebarPin() {
  const [pinned, setPinned] = useState(loadSidebarPinned);

  // Pinning never moves focus: the toggle is only reachable while the rail is
  // open, so the click or Enter that flips it already has focus where the
  // collector put it.
  function togglePinned() {
    setPinned((current) => {
      saveSidebarPinned(!current);
      return !current;
    });
  }

  return { pinned, togglePinned };
}
