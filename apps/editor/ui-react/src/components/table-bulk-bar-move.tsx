import type { JSX } from "react";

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

const moveDirectionLabel = function moveDirectionLabel(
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
  tableBulkBarMoveModule = {
    BulkBarMoveControls,
    moveReason,
  };

export default tableBulkBarMoveModule;
