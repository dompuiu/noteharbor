import { type JSX, useId } from "react";
import CloseIcon from "./close-icon";

// The Table screen's transient find bar. It floats over the current view so
// Opening it never reflows the rows, and it only ever moves a cursor over the
// List — filters, sort, selection and the URL stay exactly where they were.
interface TableFindBarProperties {
  readonly canSearchAll: boolean;
  readonly currentIndex: number;
  readonly filtersActive: boolean;
  readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly matchCount: number;
  readonly onClose: () => void;
  readonly onQueryChange: (query: string) => void;
  readonly onSearchAll: () => void;
  readonly onStep: (direction: number) => void;
  readonly pending: boolean;
  readonly query: string;
}

interface TableFindActionsProperties {
  readonly onClose: () => void;
  readonly onStep: (direction: number) => void;
  readonly singleMatch: boolean;
}

const stepDirection = function stepDirection(isShiftKey: boolean): 1 | -1 {
    if (isShiftKey) {
      return -1;
    }
    return 1;
  },
  FindPreviousIcon = function FindPreviousIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="14"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        width="14"
      >
        <path d="m18 15-6-6-6 6" />
      </svg>
    );
  },
  FindNextIcon = function FindNextIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="14"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        width="14"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    );
  },
  TableFindActions = function TableFindActions({
    onClose,
    onStep,
    singleMatch,
  }: TableFindActionsProperties): JSX.Element {
    return (
      <span className="table-find-actions">
        <button
          aria-label="Previous match"
          className="table-find-button"
          disabled={singleMatch}
          onClick={() => {
            onStep(-1);
          }}
          title="Previous match (Shift+Enter)"
          type="button"
        >
          <FindPreviousIcon />
        </button>
        <button
          aria-label="Next match"
          className="table-find-button"
          disabled={singleMatch}
          onClick={() => {
            onStep(1);
          }}
          title="Next match (Enter)"
          type="button"
        >
          <FindNextIcon />
        </button>
        <button
          aria-label="Close find"
          className="table-find-button"
          onClick={onClose}
          title="Close find (Esc)"
          type="button"
        >
          <CloseIcon size={14} />
        </button>
      </span>
    );
  },
  TableFindBar = function TableFindBar({
    canSearchAll,
    currentIndex,
    filtersActive,
    inputRef,
    matchCount,
    onClose,
    onQueryChange,
    onSearchAll,
    onStep,
    pending,
    query,
  }: TableFindBarProperties): JSX.Element {
    const countId = useId(),
      trimmedQuery = query.trim(),
      singleMatch = pending || matchCount < 2,
      handleKeyDown = function handleKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        if (event.key === "Enter") {
          event.preventDefault();
          onStep(stepDirection(event.shiftKey));
          return;
        }

        if (event.key !== "Escape") {
          return;
        }

        event.preventDefault();
        // The table's own Escape order starts with closing find, so stop the
        // Press here rather than letting the window handler run it twice.
        event.stopPropagation();
        onClose();
      };

    let countText = "Type to find";
    if (trimmedQuery) {
      if (pending) {
        countText = "Searching…";
      } else if (matchCount > 0) {
        countText = `${currentIndex + 1} of ${matchCount}`;
      } else if (filtersActive) {
        countText = "No matches in this view";
      } else {
        countText = "No notes match";
      }
    }

    return (
      <div
        aria-label="Find in this view"
        className="table-find-bar"
        role="search"
      >
        <svg
          aria-hidden="true"
          className="table-find-icon"
          fill="none"
          focusable="false"
          height="15"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.9"
          viewBox="0 0 24 24"
          width="15"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          aria-describedby={countId}
          aria-label="Find notes in this view"
          autoComplete="off"
          className="table-find-input"
          onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
            onQueryChange(event.target.value);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Find in this view…"
          ref={(element: LockedHTMLInputElement | null): void => {
            Reflect.set(inputRef, "current", element);
          }}
          type="search"
          value={query}
        />
        <span className="table-find-count" id={countId}>
          {countText}
        </span>
        {Boolean(trimmedQuery && !pending && !matchCount && canSearchAll) && (
          <button
            className="table-find-all"
            onClick={onSearchAll}
            title="Clear the filters and search every note"
            type="button"
          >
            Search all notes
          </button>
        )}
        <TableFindActions
          onClose={onClose}
          onStep={onStep}
          singleMatch={singleMatch}
        />
      </div>
    );
  };

export default TableFindBar;
