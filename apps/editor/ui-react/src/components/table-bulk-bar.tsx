import { type JSX, useCallback, useId, useRef, useState } from "react";
import tableBulkBarHelpersModule from "./table-bulk-bar-helpers";
import tableBulkBarMoveModule from "./table-bulk-bar-move";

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

const {
    deleteButtonLabel,
    handleBulkBarKeyDown,
    openPanelId,
    selectedNotesNoun,
  } = tableBulkBarHelpersModule,
  { BulkBarMoveControls, moveReason } = tableBulkBarMoveModule,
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
