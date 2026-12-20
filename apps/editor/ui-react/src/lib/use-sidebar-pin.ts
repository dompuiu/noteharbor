import sidebarPinModule from "./sidebar-pin";
import { useState } from "react";

let { loadSidebarPinned, saveSidebarPinned } = sidebarPinModule;

// The pin holds the rail open with neither hover nor focus, so it becomes part
// Of the layout instead of an overlay. It survives reload through `localStorage`
// And loading it never focuses the toggle.
const useSidebarPin = function useSidebarPin() {
  const [pinned, setPinned] = useState(loadSidebarPinned);

  // Pinning never moves focus: the toggle is only reachable while the rail is
  // Open, so the click or Enter that flips it already has focus where the
  // Collector put it. The write stays out of the state updater so a double
  // Invoke cannot toggle twice.
  let togglePinned = function togglePinned() {
    const next = !pinned;
    setPinned(next);
    saveSidebarPinned(next);
  };

  return { pinned, togglePinned };
};

export default useSidebarPin;
