// The shared shell's placement and Tab-trap helpers. The panel hangs above the
// Selection bar instead of covering the table as a modal, so its height and
// Position track the available viewport space around that bar.
const panelGap = 6,
  viewportMargin = 12,
  maxPanelHeight = 560,
  defaultPanelWidth = 440,
  defaultPanelBottom = 82,
  minPanelHeight = 180,
  viewportHeightShare = 0.7,
  panelCentre = function panelCentre(
    barBox: LockedDOMRect | undefined,
  ): number {
    if (barBox) {
      return barBox.left + barBox.width / 2;
    }
    return window.innerWidth / 2;
  },
  panelLeft = function panelLeft(centre: number, clampedWidth: number): number {
    return Math.min(
      Math.max(viewportMargin, centre - clampedWidth / 2),
      Math.max(
        viewportMargin,
        window.innerWidth - clampedWidth - viewportMargin,
      ),
    );
  },
  panelBottom = function panelBottom(
    barBox: LockedDOMRect | undefined,
  ): number {
    if (barBox) {
      return Math.max(
        viewportMargin,
        window.innerHeight - barBox.top + panelGap,
      );
    }
    return defaultPanelBottom;
  },
  panelAvailable = function panelAvailable(
    barBox: LockedDOMRect | undefined,
    bottom: number,
  ): number {
    if (barBox) {
      return barBox.top - panelGap - viewportMargin;
    }
    return window.innerHeight - bottom - viewportMargin;
  },
  panelMaxHeight = function panelMaxHeight(available: number): number {
    return Math.max(
      minPanelHeight,
      Math.min(
        maxPanelHeight,
        window.innerHeight * viewportHeightShare,
        available,
      ),
    );
  },
  // Anchors the panel's bottom edge just above the selection bar, centred over
  // It and clamped to the viewport. Using `bottom` rather than a measured `top`
  // Keeps the panel attached when its content grows or shrinks.
  panelLayout = function panelLayout(
    anchor: LockedElement | undefined,
    width: number,
  ): { bottom: number; left: number; maxHeight: number; width: number } {
    const clampedWidth = Math.min(
        width,
        window.innerWidth - viewportMargin * 2,
      ),
      barBox = anchor?.getBoundingClientRect() ?? undefined,
      bottom = panelBottom(barBox);

    return {
      bottom,
      left: panelLeft(panelCentre(barBox), clampedWidth),
      maxHeight: panelMaxHeight(panelAvailable(barBox, bottom)),
      width: clampedWidth,
    };
  },
  getPanelFocusableItems = function getPanelFocusableItems(
    panelReference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): readonly HTMLElement[] {
    return [
      ...(panelReference.current?.querySelectorAll<HTMLElement>(
        "button:not([disabled]), input:not([disabled])",
      ) ?? []),
    ];
  },
  trapPanelTab = function trapPanelTab(
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    panelReference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): void {
    const items = getPanelFocusableItems(panelReference),
      first = items.at(0),
      last = items.at(-1);

    if (!first || !last) {
      return;
    }

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  },
  bulkPanelLayoutModule = {
    defaultPanelWidth,
    panelLayout,
    trapPanelTab,
  };

export default bulkPanelLayoutModule;
