interface TabEdgeOptions {
  readonly atFirst: boolean;
  readonly atLast: boolean;
  readonly event: LockedReactKeyboardEvent<LockedHTMLDivElement>;
  readonly onLeaveBackward: () => void;
  readonly onLeaveForward: () => void;
}

interface BulkBarKeyDownOptions {
  readonly barRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly onLeaveBackward: () => void;
  readonly onLeaveForward: () => void;
}

const selectedNotesNoun = function selectedNotesNoun(
    selectedCount: number,
  ): string {
    if (selectedCount === 1) {
      return "1 selected note";
    }
    return `${selectedCount} selected notes`;
  },
  deleteButtonLabel = function deleteButtonLabel(isWorking: boolean): string {
    if (isWorking) {
      return "Working...";
    }
    return "Delete";
  },
  openPanelId = function openPanelId(
    isOpen: boolean,
    panelId: string,
  ): string | undefined {
    if (isOpen) {
      return panelId;
    }
    return undefined;
  },
  leaveBackward = function leaveBackward(
    event: TabEdgeOptions["event"],
    onLeave: () => void,
  ): void {
    event.preventDefault();
    event.stopPropagation();
    onLeave();
  },
  handleBarTabEdge = function handleBarTabEdge(options: TabEdgeOptions): void {
    if (options.event.shiftKey && options.atFirst) {
      leaveBackward(options.event, options.onLeaveBackward);
      return;
    }
    if (options.event.shiftKey || !options.atLast) {
      return;
    }
    leaveBackward(options.event, options.onLeaveForward);
  },
  barTabButtons = function barTabButtons(
    barReference: BulkBarKeyDownOptions["barRef"],
  ): readonly HTMLButtonElement[] {
    return [
      ...(barReference.current?.querySelectorAll<HTMLButtonElement>(
        "button:not([disabled]):not([tabindex='-1'])",
      ) ?? []),
    ];
  },
  handleBulkBarKeyDown = function handleBulkBarKeyDown(
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    options: BulkBarKeyDownOptions,
  ): void {
    if (event.key !== "Tab") {
      return;
    }
    const items = barTabButtons(options.barRef);
    if (items.length === 0) {
      return;
    }
    handleBarTabEdge({
      atFirst: document.activeElement === items[0],
      atLast: document.activeElement === items.at(-1),
      event,
      onLeaveBackward: options.onLeaveBackward,
      onLeaveForward: options.onLeaveForward,
    });
  },
  tableBulkBarHelpersModule = {
    deleteButtonLabel,
    handleBulkBarKeyDown,
    openPanelId,
    selectedNotesNoun,
  };

export default tableBulkBarHelpersModule;
