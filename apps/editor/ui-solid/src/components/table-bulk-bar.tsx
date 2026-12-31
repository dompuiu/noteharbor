/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Bulk bar owns focus hand-off, move reasons and selection actions. */
import { Show, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import ariaBoolean from "../lib/aria";
import decorativeSvgReference from "../lib/svg-a11y";

interface TableBulkBarProperties {
  readonly barRef?: { current: LockedHTMLDivElement | null };
  readonly canMove: boolean;
  readonly canMoveSelectionDown: boolean;
  readonly canMoveSelectionUp: boolean;
  readonly canReorder: boolean;
  readonly onClear: () => void;
  readonly onDelete: (reportWorkStarted?: () => void) => Promise<void> | void;
  readonly onLeaveBackward: () => void;
  readonly onLeaveForward: () => void;
  readonly onMove: () => void;
  readonly onMoveSelectionDown: () => void;
  readonly onMoveSelectionUp: () => void;
  readonly onOwnership: () => void;
  readonly onTags: () => void;
  readonly ownershipButtonRef?: {
    current: LockedHTMLButtonElement | null;
  };
  readonly ownershipOpen: boolean;
  readonly ownershipSaving: boolean;
  readonly saving: boolean;
  readonly selectedCount: number;
  readonly selectionContiguous: boolean;
  readonly tagsButtonRef?: { current: LockedHTMLButtonElement | null };
  readonly tagsOpen: boolean;
  readonly tagsSaving: boolean;
}

interface MoveReasonOptions {
  readonly canMove: boolean;
  readonly direction: "up" | "down";
  readonly isContiguous: boolean;
  readonly isSaving: boolean;
}

const moveArrowPath = function moveArrowPath(direction: "up" | "down"): string {
    if (direction === "up") {
      return "M12 19V5m0 0-6 6m6-6 6 6";
    }
    return "M12 5v14m0 0-6-6m6 6 6-6";
  },
  directionEdge = function directionEdge(direction: "up" | "down"): string {
    if (direction === "up") {
      return "top";
    }
    return "bottom";
  },
  selectedNotesNoun = function selectedNotesNoun(
    selectedCount: number,
  ): string {
    if (selectedCount === 1) {
      return "1 selected note";
    }
    return `${String(selectedCount)} selected notes`;
  },
  deleteButtonLabel = function deleteButtonLabel(isWorking: boolean): string {
    if (isWorking) {
      return "Working...";
    }
    return "Delete";
  },
  openPanelId = function openPanelId(
    isOpen: boolean,
    id: string,
  ): string | undefined {
    if (isOpen) {
      return id;
    }
    return undefined;
  },
  optionalString = function optionalString(
    isPresent: boolean,
    value: string,
  ): string | undefined {
    if (isPresent) {
      return value;
    }
    return undefined;
  },
  optionalTrue = function optionalTrue(isPresent: boolean): "true" | undefined {
    if (isPresent) {
      return "true";
    }
    return undefined;
  },
  disabledTabIndex = function disabledTabIndex(
    isDisabled: boolean,
  ): -1 | undefined {
    if (isDisabled) {
      return -1;
    }
    return undefined;
  },
  leaveBulkBar = function leaveBulkBar(
    event: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
    onLeave: () => void,
  ): void {
    event.preventDefault();
    event.stopPropagation();
    onLeave();
  },
  bulkBarButtons = function bulkBarButtons(
    bar: LockedHTMLDivElement | null,
  ): readonly HTMLButtonElement[] {
    if (bar === null) {
      return [];
    }
    return [
      ...bar.querySelectorAll<HTMLButtonElement>(
        "button:not([disabled]):not([tabindex='-1'])",
      ),
    ];
  },
  MoveArrow = function MoveArrow(properties: {
    readonly direction: "up" | "down";
  }): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        height="13"
        ref={decorativeSvgReference}
        viewBox="0 0 24 24"
        width="13"
      >
        <path
          d={moveArrowPath(properties.direction)}
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
        />
      </svg>
    );
  },
  ClearIcon = function ClearIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        height="13"
        ref={decorativeSvgReference}
        viewBox="0 0 24 24"
        width="13"
      >
        <path
          d="M6 6l12 12M18 6L6 18"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
        />
      </svg>
    );
  },
  moveReason = function moveReason(
    options: MoveReasonOptions,
  ): string | undefined {
    if (!options.isContiguous) {
      return "Select a continuous range to reorder";
    }
    if (options.isSaving) {
      return "Saving manual order…";
    }
    if (options.canMove) {
      return undefined;
    }
    return `The selection is already at the ${directionEdge(options.direction)}`;
  },
  MoveButton = function MoveButton(properties: {
    readonly busy: boolean;
    readonly canMove: boolean;
    readonly contiguous: boolean;
    readonly direction: "up" | "down";
    readonly onClick: () => void;
    readonly saving: boolean;
    readonly selectedCount: number;
  }): JSX.Element {
    const reason = function reason(): string | undefined {
        return moveReason({
          canMove: properties.canMove,
          direction: properties.direction,
          isContiguous: properties.contiguous,
          isSaving: properties.saving,
        });
      },
      reasonId = (): string => `bulk-move-${properties.direction}-reason`,
      noun = (): string => selectedNotesNoun(properties.selectedCount),
      isDisabled = (): boolean => properties.busy || reason() !== undefined;
    return (
      <>
        <button
          aria-describedby={optionalString(isDisabled(), reasonId())}
          aria-disabled={optionalTrue(isDisabled())}
          aria-label={`Move ${noun()} ${properties.direction}`}
          class="table-bulk-bar-move"
          onClick={(): void => {
            if (!isDisabled()) {
              properties.onClick();
            }
          }}
          tabindex={disabledTabIndex(isDisabled())}
          title={reason() ?? `Move ${noun()} ${properties.direction}`}
          type="button"
        >
          <MoveArrow direction={properties.direction} />
        </button>
        <Show when={reason()}>
          <span class="table-bulk-bar-note" id={reasonId()}>
            {reason()}
          </span>
        </Show>
      </>
    );
  },
  TableBulkBar = function TableBulkBar(
    properties: TableBulkBarProperties,
  ): JSX.Element {
    const [working, setWorking] = createSignal(false),
      workingReference = { current: false },
      reportWorkStarted = function reportWorkStarted(): void {
        workingReference.current = true;
        setWorking(true);
      },
      handleDelete = async function handleDelete(): Promise<void> {
        if (workingReference.current) {
          return;
        }
        try {
          await properties.onDelete(reportWorkStarted);
        } finally {
          workingReference.current = false;
          setWorking(false);
        }
      },
      isBusy = function isBusy(): boolean {
        return (
          working() ||
          properties.saving ||
          properties.tagsSaving ||
          properties.ownershipSaving
        );
      },
      handleTabEdge = function handleTabEdge(
        event: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
        buttons: readonly HTMLButtonElement[],
      ): void {
        if (event.shiftKey && document.activeElement === buttons[0]) {
          leaveBulkBar(event, properties.onLeaveBackward);
          return;
        }
        if (event.shiftKey || document.activeElement !== buttons.at(-1)) {
          return;
        }
        leaveBulkBar(event, properties.onLeaveForward);
      },
      handleKeyDown = function handleKeyDown(
        event: LockedDOMKeyboardEvent<LockedHTMLDivElement>,
      ): void {
        if (event.key !== "Tab" || !properties.barRef) {
          return;
        }
        const buttons = bulkBarButtons(properties.barRef.current);
        if (buttons.length === 0) {
          return;
        }
        handleTabEdge(event, buttons);
      };
    return (
      <div
        aria-busy={optionalTrue(isBusy())}
        aria-label="Selection actions"
        class="table-bulk-bar"
        onKeyDown={handleKeyDown}
        ref={(element: LockedHTMLDivElement | null): void => {
          if (properties.barRef) {
            properties.barRef.current = element;
          }
        }}
        role="region"
      >
        <span class="table-bulk-bar-count">
          {properties.selectedCount} selected
        </span>
        <span aria-hidden="true" class="table-bulk-bar-separator" />
        <Show when={properties.canReorder}>
          <MoveButton
            busy={isBusy()}
            canMove={properties.canMoveSelectionUp}
            contiguous={properties.selectionContiguous}
            direction="up"
            onClick={properties.onMoveSelectionUp}
            saving={properties.saving}
            selectedCount={properties.selectedCount}
          />
          <MoveButton
            busy={isBusy()}
            canMove={properties.canMoveSelectionDown}
            contiguous={properties.selectionContiguous}
            direction="down"
            onClick={properties.onMoveSelectionDown}
            saving={properties.saving}
            selectedCount={properties.selectedCount}
          />
        </Show>
        <Show when={properties.canMove}>
          <button
            disabled={isBusy()}
            onClick={(): void => {
              properties.onMove();
            }}
            type="button"
          >
            Move to…
          </button>
        </Show>
        <button
          aria-controls={openPanelId(properties.tagsOpen, "bulk-tag-panel")}
          aria-expanded={ariaBoolean(properties.tagsOpen)}
          aria-haspopup="dialog"
          class="table-bulk-bar-tags"
          disabled={isBusy()}
          onClick={(): void => {
            properties.onTags();
          }}
          ref={(element: LockedHTMLButtonElement | null): void => {
            if (properties.tagsButtonRef) {
              properties.tagsButtonRef.current = element;
            }
          }}
          type="button"
        >
          Tags…
        </button>
        <button
          aria-controls={openPanelId(
            properties.ownershipOpen,
            "bulk-ownership-panel",
          )}
          aria-expanded={ariaBoolean(properties.ownershipOpen)}
          aria-haspopup="dialog"
          class="table-bulk-bar-ownership"
          disabled={isBusy()}
          onClick={(): void => {
            properties.onOwnership();
          }}
          ref={(element: LockedHTMLButtonElement | null): void => {
            if (properties.ownershipButtonRef) {
              properties.ownershipButtonRef.current = element;
            }
          }}
          type="button"
        >
          Ownership…
        </button>
        <button
          class="table-bulk-bar-delete"
          disabled={isBusy()}
          onClick={(): void => {
            void handleDelete();
          }}
          type="button"
        >
          {deleteButtonLabel(working())}
        </button>
        <button
          aria-label="Clear selection"
          class="table-bulk-bar-clear"
          onClick={(): void => {
            properties.onClear();
          }}
          title="Clear selection"
          type="button"
        >
          <ClearIcon />
        </button>
      </div>
    );
  };

export default TableBulkBar;
