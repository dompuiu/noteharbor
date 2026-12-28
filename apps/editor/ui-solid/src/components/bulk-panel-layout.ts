const PANEL_GAP = 6,
  EDGE_MARGIN = 12,
  MAX_HEIGHT = 560,
  defaultPanelWidth = 440,
  defaultPanelBottom = 82,
  MIN_HEIGHT = 180,
  HEIGHT_SHARE = 0.7,
  centerForBar = function centerForBar(
    barBox: LockedDOMRect | undefined,
  ): number {
    if (!barBox) {
      return window.innerWidth / 2;
    }
    return barBox.left + barBox.width / 2;
  },
  leftForCentre = function leftForCentre(
    center: number,
    width: number,
  ): number {
    const desired = center - width / 2,
      maxLeft = Math.max(EDGE_MARGIN, window.innerWidth - width - EDGE_MARGIN);
    return Math.min(Math.max(EDGE_MARGIN, desired), maxLeft);
  },
  bottomForBar = function bottomForBar(
    barBox: LockedDOMRect | undefined,
  ): number {
    if (!barBox) {
      return defaultPanelBottom;
    }
    return Math.max(EDGE_MARGIN, window.innerHeight - barBox.top + PANEL_GAP);
  },
  availableForBar = function availableForBar(
    barBox: LockedDOMRect | undefined,
    bottom: number,
  ): number {
    if (!barBox) {
      return window.innerHeight - bottom - EDGE_MARGIN;
    }
    return barBox.top - PANEL_GAP - EDGE_MARGIN;
  },
  heightForAvailable = function heightForAvailable(available: number): number {
    const viewportCap = window.innerHeight * HEIGHT_SHARE;
    return Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, viewportCap, available));
  },
  layoutForPanel = function layoutForPanel(
    anchor: LockedElement | undefined,
    width: number,
  ): { bottom: number; left: number; maxHeight: number; width: number } {
    const clampedWidth = Math.min(width, window.innerWidth - EDGE_MARGIN * 2),
      barBox = anchor?.getBoundingClientRect(),
      bottom = bottomForBar(barBox),
      available = availableForBar(barBox, bottom);

    return {
      bottom,
      left: leftForCentre(centerForBar(barBox), clampedWidth),
      maxHeight: heightForAvailable(available),
      width: clampedWidth,
    };
  },
  focusablePanelItems = function focusablePanelItems(
    panel: LockedHTMLDivElement | undefined,
  ): readonly HTMLElement[] {
    if (!panel) {
      return [];
    }
    return [
      ...panel.querySelectorAll<HTMLElement>(
        "button:not([disabled]), input:not([disabled])",
      ),
    ];
  },
  movePanelFocus = function movePanelFocus(
    event: LockedDOMKeyboardEvent,
    target: LockedHTMLElement,
  ): void {
    event.preventDefault();
    target.focus();
  },
  trapTab = function trapTab(
    event: LockedDOMKeyboardEvent,
    panel?: LockedHTMLDivElement,
  ): void {
    const items = focusablePanelItems(panel),
      firstItem = items.at(0),
      lastItem = items.at(-1);

    if (!firstItem || !lastItem) {
      return;
    }
    if (event.shiftKey && document.activeElement === firstItem) {
      movePanelFocus(event, lastItem);
    } else if (!event.shiftKey && document.activeElement === lastItem) {
      movePanelFocus(event, firstItem);
    }
  },
  primaryLabelFor = function primaryLabelFor(
    idleLabel: string,
    isSaving: boolean,
  ): string {
    if (isSaving) {
      return "Applying…";
    }
    return idleLabel;
  },
  bulkPanelLayoutModule = {
    defaultPanelWidth,
    panelLayout: layoutForPanel,
    resolvePrimaryContent: primaryLabelFor,
    trapPanelTab: trapTab,
  };

export default bulkPanelLayoutModule;
