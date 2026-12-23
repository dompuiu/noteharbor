import { type JSX, useCallback, useId, useRef, useState } from "react";

// The selection actions bar. It sits at the bottom of the table and belongs to
// The row's tab cycle. It owns the progress of the bulk action it starts, so a
// Running delete repaints the bar alone instead of committing the Table screen.
interface TableBulkBarProperties {
  readonly barRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly canMove?: boolean;
  readonly canMoveSelectionDown?: boolean;
  readonly canMoveSelectionUp?: boolean;
  readonly canReorder?: boolean;
  readonly onClear: () => void;
  readonly onDelete: (onWorkStarted: () => void) => void | Promise<void>;
  readonly onLeaveBackward: () => void;
  readonly onLeaveForward: () => void;
  readonly onMove: () => void;
  readonly onMoveSelectionDown: () => void;
  readonly onMoveSelectionUp: () => void;
  readonly onOwnership: () => void;
  readonly onTags: () => void;
  readonly ownershipButtonRef: LockedReference<LockedHTMLButtonElement>;
  readonly ownershipOpen?: boolean;
  readonly ownershipSaving?: boolean;
  readonly selectedCount: number;
  readonly selectionContiguous?: boolean;
  readonly saving?: boolean;
  readonly tagsButtonRef: LockedReference<LockedHTMLButtonElement>;
  readonly tagsOpen?: boolean;
  readonly tagsSaving?: boolean;
}

interface BulkBarMoveIconProperties {
  readonly direction: "up" | "down";
}

interface BulkBarMoveButtonProperties {
  readonly direction: "up" | "down";
  readonly disabled: boolean;
  readonly onClick: () => void;
  readonly reason: string | undefined;
  readonly reasonId: string;
  readonly selectedNoun: string;
}

interface BulkBarMoveControlsProperties {
  readonly moveDownDisabled: boolean;
  readonly moveDownReason: string | undefined;
  readonly moveDownReasonId: string;
  readonly moveUpDisabled: boolean;
  readonly moveUpReason: string | undefined;
  readonly moveUpReasonId: string;
  readonly onMoveSelectionDown: () => void;
  readonly onMoveSelectionUp: () => void;
  readonly selectedNoun: string;
}

const selectedNotesNoun = function selectedNotesNoun(
    selectedCount: number,
  ): string {
    if (selectedCount === 1) {
      return "1 selected note";
    }
    return `${selectedCount} selected notes`;
  },
  moveDirectionLabel = function moveDirectionLabel(
    direction: "up" | "down",
  ): string {
    if (direction === "up") {
      return "top";
    }
    return "bottom";
  },
  moveReason = function moveReason({
    canMove,
    direction,
    saving,
    selectionContiguous,
  }: {
    readonly canMove: boolean;
    readonly direction: "up" | "down";
    readonly saving: boolean;
    readonly selectionContiguous: boolean;
  }): string | undefined {
    if (!selectionContiguous) {
      return "Select a continuous range to reorder";
    }

    if (saving) {
      return "Saving manual order…";
    }

    if (canMove) {
      return undefined;
    }

    const label = moveDirectionLabel(direction);
    return `The selection is already at the ${label}`;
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
  moveButtonDescribedBy = function moveButtonDescribedBy(
    reason: string | undefined,
    reasonId: string,
  ): string | undefined {
    if (reason !== undefined && reason !== "") {
      return reasonId;
    }
    return undefined;
  },
  moveButtonOnClick = function moveButtonOnClick(
    isDisabled: boolean,
    onClick: () => void,
  ): (() => void) | undefined {
    if (isDisabled) {
      return undefined;
    }
    return onClick;
  },
  moveButtonTabIndex = function moveButtonTabIndex(
    isDisabled: boolean,
  ): number | undefined {
    if (isDisabled) {
      return -1;
    }
    return undefined;
  },
  BulkBarMoveIcon = function BulkBarMoveIcon({
    direction,
  }: BulkBarMoveIconProperties): JSX.Element {
    if (direction === "up") {
      return (
        <svg
          aria-hidden="true"
          focusable="false"
          height="13"
          viewBox="0 0 24 24"
          width="13"
        >
          <path
            d="M12 19V5m0 0-6 6m6-6 6 6"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      );
    }

    return (
      <svg
        aria-hidden="true"
        focusable="false"
        height="13"
        viewBox="0 0 24 24"
        width="13"
      >
        <path
          d="M12 5v14m0 0-6-6m6 6 6-6"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );
  },
  BulkBarMoveButton = function BulkBarMoveButton({
    direction,
    disabled,
    onClick,
    reason,
    reasonId,
    selectedNoun,
  }: BulkBarMoveButtonProperties): JSX.Element {
    const describedBy = moveButtonDescribedBy(reason, reasonId),
      handleClick = moveButtonOnClick(disabled, onClick),
      tabIndex = moveButtonTabIndex(disabled),
      title = reason ?? `Move ${selectedNoun} ${direction}`;

    return (
      <>
        <button
          aria-describedby={describedBy}
          aria-disabled={disabled || undefined}
          aria-label={`Move ${selectedNoun} ${direction}`}
          className="table-bulk-bar-move"
          onClick={handleClick}
          tabIndex={tabIndex}
          title={title}
          type="button"
        >
          <BulkBarMoveIcon direction={direction} />
        </button>
        {Boolean(reason) && (
          <span className="table-bulk-bar-note" id={reasonId}>
            {reason}
          </span>
        )}
      </>
    );
  },
  BulkBarMoveControls = function BulkBarMoveControls({
    moveDownDisabled,
    moveDownReason,
    moveDownReasonId,
    moveUpDisabled,
    moveUpReason,
    moveUpReasonId,
    onMoveSelectionDown,
    onMoveSelectionUp,
    selectedNoun,
  }: BulkBarMoveControlsProperties): JSX.Element {
    return (
      <>
        <BulkBarMoveButton
          direction="up"
          disabled={moveUpDisabled}
          onClick={onMoveSelectionUp}
          reason={moveUpReason}
          reasonId={moveUpReasonId}
          selectedNoun={selectedNoun}
        />
        <BulkBarMoveButton
          direction="down"
          disabled={moveDownDisabled}
          onClick={onMoveSelectionDown}
          reason={moveDownReason}
          reasonId={moveDownReasonId}
          selectedNoun={selectedNoun}
        />
      </>
    );
  },
  BulkBarClearIcon = function BulkBarClearIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        height="13"
        viewBox="0 0 24 24"
        width="13"
      >
        <path
          d="M6 6l12 12M18 6L6 18"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );
  },
  TableBulkBar = function TableBulkBar({
    barRef,
    canMove = false,
    canMoveSelectionDown = false,
    canMoveSelectionUp = false,
    canReorder = false,
    onClear,
    onDelete,
    onLeaveBackward,
    onLeaveForward,
    onMove,
    onMoveSelectionDown,
    onMoveSelectionUp,
    onOwnership,
    onTags,
    ownershipButtonRef,
    ownershipOpen = false,
    ownershipSaving = false,
    selectedCount,
    selectionContiguous = false,
    saving = false,
    tagsButtonRef,
    tagsOpen = false,
    tagsSaving = false,
  }: TableBulkBarProperties): JSX.Element {
    const [working, setWorking] = useState(false),
      workingReference = useRef(false),
      busy = working || ownershipSaving,
      moveReasonId = useId(),
      moveUpReasonId = `${moveReasonId}-up`,
      moveDownReasonId = `${moveReasonId}-down`,
      selectedNoun = selectedNotesNoun(selectedCount),
      moveUpReason = moveReason({
        canMove: canMoveSelectionUp,
        direction: "up",
        saving,
        selectionContiguous,
      }),
      moveDownReason = moveReason({
        canMove: canMoveSelectionDown,
        direction: "down",
        saving,
        selectionContiguous,
      }),
      moveUpDisabled = busy || moveUpReason !== undefined,
      moveDownDisabled = busy || moveDownReason !== undefined,
      handleDelete = async function handleDelete(): Promise<void> {
        // The disabled button already blocks a second click, but the flag makes the
        // Guard true for the rest of the current task too.
        if (workingReference.current) {
          return;
        }

        // A bulk delete asks before it acts, so progress can only start once the
        // Collector answers: flipping the pill to "Working..." while the dialog is
        // Still open reads as though the deletion already began.
        const reportWorkStarted = function reportWorkStarted(): void {
            workingReference.current = true;
            setWorking(true);
          },
          runDelete = async (): Promise<void> => onDelete(reportWorkStarted);

        // The delete clears the selection when it finishes, which unmounts this
        // Bar; the reset then lands on an unmounted component and is a no-op.
        try {
          await runDelete();
        } finally {
          workingReference.current = false;
          setWorking(false);
        }
      },
      handleKeyDown = function handleKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
      ): void {
        handleBulkBarKeyDown(event, {
          barRef,
          onLeaveBackward,
          onLeaveForward,
        });
      },
      barReferenceCallback = useCallback(
        (element: LockedHTMLDivElement | null): void => {
          Reflect.set(barRef, "current", element);
        },
        [barRef],
      ),
      tagsButtonReferenceCallback = useCallback(
        (element: LockedHTMLButtonElement | null): void => {
          const reference = tagsButtonRef;
          if (typeof reference === "function") {
            reference(element);
          } else if (reference) {
            Reflect.set(reference, "current", element);
          }
        },
        [tagsButtonRef],
      ),
      ownershipButtonReferenceCallback = useCallback(
        (element: LockedHTMLButtonElement | null): void => {
          const reference = ownershipButtonRef;
          if (typeof reference === "function") {
            reference(element);
          } else if (reference) {
            Reflect.set(reference, "current", element);
          }
        },
        [ownershipButtonRef],
      );

    return (
      <div
        aria-busy={busy || undefined}
        aria-label="Selection actions"
        className="table-bulk-bar"
        onKeyDown={handleKeyDown}
        ref={barReferenceCallback}
        role="region"
      >
        <span className="table-bulk-bar-count">{selectedCount} selected</span>
        <span aria-hidden="true" className="table-bulk-bar-separator" />
        {canReorder && (
          <BulkBarMoveControls
            moveDownDisabled={moveDownDisabled}
            moveDownReason={moveDownReason}
            moveDownReasonId={moveDownReasonId}
            moveUpDisabled={moveUpDisabled}
            moveUpReason={moveUpReason}
            moveUpReasonId={moveUpReasonId}
            onMoveSelectionDown={onMoveSelectionDown}
            onMoveSelectionUp={onMoveSelectionUp}
            selectedNoun={selectedNoun}
          />
        )}
        {canMove && (
          <button disabled={busy} onClick={onMove} type="button">
            Move to…
          </button>
        )}
        <button
          aria-controls={openPanelId(tagsOpen, "bulk-tag-panel")}
          aria-expanded={tagsOpen}
          aria-haspopup="dialog"
          className="table-bulk-bar-tags"
          disabled={busy || tagsSaving}
          onClick={onTags}
          ref={tagsButtonReferenceCallback}
          type="button"
        >
          Tags…
        </button>
        <button
          aria-controls={openPanelId(ownershipOpen, "bulk-ownership-panel")}
          aria-expanded={ownershipOpen}
          aria-haspopup="dialog"
          className="table-bulk-bar-ownership"
          disabled={busy || tagsSaving}
          onClick={onOwnership}
          ref={ownershipButtonReferenceCallback}
          type="button"
        >
          Ownership…
        </button>
        <button
          className="table-bulk-bar-delete"
          disabled={busy}
          onClick={() => {
            void handleDelete();
          }}
          type="button"
        >
          {deleteButtonLabel(working)}
        </button>
        <button
          aria-label="Clear selection"
          className="table-bulk-bar-clear"
          onClick={onClear}
          title="Clear selection"
          type="button"
        >
          <BulkBarClearIcon />
        </button>
      </div>
    );
  };

export default TableBulkBar;
