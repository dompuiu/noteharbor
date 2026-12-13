import { useEffect, useRef, useState } from "react";

// The panel's content is taller than its viewport on small windows, so the
// scroll region grows a fade on the edge that has more content. A zero-height
// box (a hidden panel, or jsdom) reports neither fade.
export function usePanelScrollFades(dependencies: readonly unknown[]) {
  const panelScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);

  function updatePanelScrollFades() {
    const element = panelScrollRef.current;

    if (!element) {
      setCanScrollUp(false);
      setCanScrollDown(false);
      return;
    }

    setCanScrollUp(element.scrollTop > 1);
    setCanScrollDown(
      element.scrollHeight - element.clientHeight - element.scrollTop > 1,
    );
  }

  useEffect(() => {
    updatePanelScrollFades();

    // The first measurement runs before the browser has laid the panel out,
    // so take it once more on the next task.
    const timer = window.setTimeout(updatePanelScrollFades, 0);
    window.addEventListener("resize", updatePanelScrollFades);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", updatePanelScrollFades);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);

  const scrollFadeClass =
    canScrollUp && canScrollDown
      ? " import-panel-scroll--fade-both"
      : canScrollUp
        ? " import-panel-scroll--fade-top"
        : canScrollDown
          ? " import-panel-scroll--fade-bottom"
          : "";

  return { panelScrollRef, scrollFadeClass, updatePanelScrollFades };
}
