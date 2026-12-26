"use no memo";

import sidebarPinModule from "./sidebar-pin";
import { useState } from "react";

// The pin holds the rail open with neither hover nor focus, so it becomes part
// Of the layout instead of an overlay. It survives reload through `localStorage`
// And loading it never focuses the toggle.
const { loadSidebarPinned, saveSidebarPinned } = sidebarPinModule,
  useSidebarPin = function useSidebarPin(): {
    pinned: boolean;
    togglePinned: () => void;
  } {
    const [pinned, setPinned] = useState(loadSidebarPinned),
      // Pinning never moves focus: the toggle is only reachable while the rail is
      // Open, so the click or Enter that flips it already has focus where the
      // Collector put it. The write stays out of the state updater so a double
      // Invoke cannot toggle twice.
      togglePinned = function togglePinned(): void {
        const isNext = !pinned;
        setPinned(isNext);
        saveSidebarPinned(isNext);
      };

    return { pinned, togglePinned };
  };

export default useSidebarPin;
