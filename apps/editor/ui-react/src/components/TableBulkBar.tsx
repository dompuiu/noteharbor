import { useId, useRef, useState } from "react";
import type { Ref, RefObject } from "react";

// The selection actions bar. It sits at the bottom of the table and belongs to
// The row's tab cycle. It owns the progress of the bulk action it starts, so a
// Running delete repaints the bar alone instead of committing the Table screen.
interface TableBulkBarProps {
  barRef: RefObject<HTMLDivElement | null>;
  canMove?: boolean;
  canMoveSelectionDown?: boolean;
  canMoveSelectionUp?: boolean;
  canReorder?: boolean;
  onClear: () => void;
  onDelete: (onWorkStarted: () => void) => void | Promise<void>;
  onLeaveBackward: () => void;
  onLeaveForward: () => void;
  onMove: () => void;
  onMoveSelectionDown: () => void;
  onMoveSelectionUp: () => void;
  onOwnership: () => void;
  onTags: () => void;
  ownershipButtonRef: Ref<HTMLButtonElement>;
  ownershipOpen?: boolean;
  ownershipSaving?: boolean;
  selectedCount: number;
  selectionContiguous?: boolean;
  saving?: boolean;
  tagsButtonRef: Ref<HTMLButtonElement>;
  tagsOpen?: boolean;
  tagsSaving?: boolean;
}

export const TableBulkBar = function TableBulkBar({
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
}: TableBulkBarProps) {
  const [working, setWorking] = useState(false),
    workingRef = useRef(false),
    busy = working || ownershipSaving,
    moveReasonId = useId(),
    moveUpReasonId = `${moveReasonId}-up`,
    moveDownReasonId = `${moveReasonId}-down`,
    selectedNoun = `${selectedCount} selected note${selectedCount === 1 ? "" : "s"}`;

  let moveReason = function moveReason(
    direction: "up" | "down",
    canMove: boolean,
  ): string | null {
    if (!selectionContiguous) {
      return "Select a continuous range to reorder";
    }

    if (saving) {
      return "Saving manual order…";
    }

    return canMove
      ? null
      : `The selection is already at the ${direction === "up" ? "top" : "bottom"}`;
  };

  {
    const moveUpReason = moveReason("up", canMoveSelectionUp),
      moveDownReason = moveReason("down", canMoveSelectionDown),
      moveUpDisabled = busy || moveUpReason != null,
      moveDownDisabled = busy || moveDownReason != null;

    let handleDelete = async function handleDelete() {
        // The disabled button already blocks a second click, but the flag makes the
        // Guard true for the rest of the current task too.
        if (workingRef.current) {
          return;
        }

        // A bulk delete asks before it acts, so progress can only start once the
        // Collector answers: flipping the pill to "Working..." while the dialog is
        // Still open reads as though the deletion already began.
        let reportWorkStarted = function reportWorkStarted() {
          workingRef.current = true;
          setWorking(true);
        };

        const runDelete = async () => onDelete(reportWorkStarted);
        // The delete clears the selection when it finishes, which unmounts this
        // Bar; the reset then lands on an unmounted component and is a no-op.
        await runDelete().finally(() => {
          workingRef.current = false;
          setWorking(false);
        });
      },
      handleKeyDown = function handleKeyDown(
        event: React.KeyboardEvent<HTMLDivElement>,
      ) {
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

        {
          const atFirst = document.activeElement === items[0],
            atLast = document.activeElement === items.at(-1);

          // The bar sits between a row and its controls in the tab cycle: forward
          // From the last control lands on the row's checkbox, backward from the
          // First one lands on the row's actions menu button.
          if (event.shiftKey && atFirst) {
            event.preventDefault();
            event.stopPropagation();
            onLeaveBackward();
            return;
          }

          if (!event.shiftKey && atLast) {
            event.preventDefault();
            event.stopPropagation();
            onLeaveForward();
          }
        }
      };

    return (
      <div
        aria-busy={busy || undefined}
        aria-label="Selection actions"
        className="table-bulk-bar"
        onKeyDown={handleKeyDown}
        ref={barRef}
        role="region"
      >
        <span className="table-bulk-bar-count">{selectedCount} selected</span>
        <span aria-hidden="true" className="table-bulk-bar-separator" />
        {canReorder ? (
          <>
            <button
              aria-describedby={moveUpReason ? moveUpReasonId : undefined}
              aria-disabled={moveUpDisabled || undefined}
              aria-label={`Move ${selectedNoun} up`}
              className="table-bulk-bar-move"
              onClick={moveUpDisabled ? undefined : onMoveSelectionUp}
              tabIndex={moveUpDisabled ? -1 : undefined}
              title={moveUpReason ?? `Move ${selectedNoun} up`}
              type="button"
            >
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
            </button>
            {moveUpReason ? (
              <span className="table-bulk-bar-note" id={moveUpReasonId}>
                {moveUpReason}
              </span>
            ) : null}
            <button
              aria-describedby={moveDownReason ? moveDownReasonId : undefined}
              aria-disabled={moveDownDisabled || undefined}
              aria-label={`Move ${selectedNoun} down`}
              className="table-bulk-bar-move"
              onClick={moveDownDisabled ? undefined : onMoveSelectionDown}
              tabIndex={moveDownDisabled ? -1 : undefined}
              title={moveDownReason ?? `Move ${selectedNoun} down`}
              type="button"
            >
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
            </button>
            {moveDownReason ? (
              <span className="table-bulk-bar-note" id={moveDownReasonId}>
                {moveDownReason}
              </span>
            ) : null}
          </>
        ) : null}
        {canMove ? (
          <button disabled={busy} onClick={onMove} type="button">
            Move to…
          </button>
        ) : null}
        <button
          aria-controls={tagsOpen ? "bulk-tag-panel" : undefined}
          aria-expanded={tagsOpen}
          aria-haspopup="dialog"
          className="table-bulk-bar-tags"
          disabled={busy || tagsSaving}
          onClick={onTags}
          ref={tagsButtonRef}
          type="button"
        >
          Tags…
        </button>
        <button
          aria-controls={ownershipOpen ? "bulk-ownership-panel" : undefined}
          aria-expanded={ownershipOpen}
          aria-haspopup="dialog"
          className="table-bulk-bar-ownership"
          disabled={busy || tagsSaving}
          onClick={onOwnership}
          ref={ownershipButtonRef}
          type="button"
        >
          Ownership…
        </button>
        <button
          className="table-bulk-bar-delete"
          disabled={busy}
          onClick={handleDelete}
          type="button"
        >
          {working ? "Working..." : "Delete"}
        </button>
        <button
          aria-label="Clear selection"
          className="table-bulk-bar-clear"
          onClick={onClear}
          title="Clear selection"
          type="button"
        >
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
        </button>
      </div>
    );
  }
};
