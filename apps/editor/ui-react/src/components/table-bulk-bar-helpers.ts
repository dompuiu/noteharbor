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
  handleBarTabEdge = function handleBarTabEdge({
    atFirst,
    atLast,
    event,
    onLeaveBackward,
    onLeaveForward,
  }: {
    readonly atFirst: boolean;
    readonly atLast: boolean;
    readonly event: LockedReactKeyboardEvent<LockedHTMLDivElement>;
    readonly onLeaveBackward: () => void;
    readonly onLeaveForward: () => void;
  }): void {
    if (event.shiftKey && atFirst) {
      event.preventDefault();
      event.stopPropagation();
      onLeaveBackward();
      return;
    }

    if (event.shiftKey || !atLast) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    onLeaveForward();
  },
  handleBulkBarKeyDown = function handleBulkBarKeyDown(
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
    {
      barRef,
      onLeaveBackward,
      onLeaveForward,
    }: {
      readonly barRef: LockedReferenceObject<LockedHTMLDivElement | null>;
      readonly onLeaveBackward: () => void;
      readonly onLeaveForward: () => void;
    },
  ): void {
    if (event.key !== "Tab") {
      return;
    }

    const items = [
      ...(barRef.current?.querySelectorAll<HTMLButtonElement>(
        "button:not([disabled]):not([tabindex='-1'])",
      ) ?? []),
    ];

    if (items.length === 0) {
      return;
    }

    handleBarTabEdge({
      atFirst: document.activeElement === items[0],
      atLast: document.activeElement === items.at(-1),
      event,
      onLeaveBackward,
      onLeaveForward,
    });
  },
  tableBulkBarHelpersModule = {
    deleteButtonLabel,
    handleBulkBarKeyDown,
    openPanelId,
    selectedNotesNoun,
  };

export default tableBulkBarHelpersModule;
