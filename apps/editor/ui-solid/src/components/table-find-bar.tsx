/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Find bar owns count text, search-all state and keyboard shortcuts for one input. */
import CloseIcon from "./close-icon";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import decorativeSvgReference from "../lib/svg-a11y";
import reactiveModule from "../lib/reactive";

const { createDomId } = reactiveModule,
  SearchIcon = function SearchIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        class="table-find-icon"
        fill="none"
        height="15"
        ref={decorativeSvgReference}
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="1.9"
        viewBox="0 0 24 24"
        width="15"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    );
  },
  stepPath = function stepPath(isPrevious: boolean): string {
    if (isPrevious) {
      return "m18 15-6-6-6 6";
    }
    return "m6 9 6 6 6-6";
  },
  StepIcon = function StepIcon(properties: {
    readonly previous: boolean;
  }): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        height="14"
        ref={decorativeSvgReference}
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="2"
        viewBox="0 0 24 24"
        width="14"
      >
        <path d={stepPath(properties.previous)} />
      </svg>
    );
  },
  stepDirection = function stepDirection(isShiftKey: boolean): 1 | -1 {
    if (isShiftKey) {
      return -1;
    }
    return 1;
  },
  TableFindBar = function TableFindBar(
    properties: TableViewTypes.TableFindBarProperties,
  ): JSX.Element {
    const countId = createDomId("table-find-count"),
      trimmed = (): string => properties.query.trim(),
      countText = function countText(): string {
        if (!trimmed()) {
          return "Type to find";
        }
        if (properties.pending) {
          return "Searching…";
        }
        if (properties.matchCount > 0) {
          return `${String(properties.currentIndex + 1)} of ${String(properties.matchCount)}`;
        }
        if (properties.filtersActive) {
          return "No matches in this view";
        }
        return "No notes match";
      },
      isSingleMatch = (): boolean =>
        properties.pending || properties.matchCount < 2,
      isSearchAllVisible = function isSearchAllVisible(): boolean {
        return (
          Boolean(trimmed()) &&
          !properties.pending &&
          properties.matchCount === 0 &&
          properties.canSearchAll
        );
      };
    return (
      <div aria-label="Find in this view" class="table-find-bar" role="search">
        <SearchIcon />
        <input
          aria-describedby={countId}
          aria-label="Find notes in this view"
          autocomplete="off"
          class="table-find-input"
          onInput={(event): void => {
            properties.onQueryChange(event.currentTarget.value);
          }}
          onKeyDown={(event): void => {
            if (event.key === "Enter") {
              event.preventDefault();
              properties.onStep(stepDirection(event.shiftKey));
              return;
            }
            if (event.key !== "Escape") {
              return;
            }

            event.preventDefault();
            event.stopPropagation();
            properties.onClose();
          }}
          placeholder="Find in this view…"
          ref={(element: LockedHTMLInputElement | null): void => {
            properties.inputRef.current = element;
          }}
          type="search"
          value={properties.query}
        />
        <span class="table-find-count" id={countId}>
          {countText()}
        </span>
        <Show when={isSearchAllVisible()}>
          <button
            class="table-find-all"
            onClick={(): void => {
              properties.onSearchAll();
            }}
            title="Clear the filters and search every note"
            type="button"
          >
            Search all notes
          </button>
        </Show>
        <span class="table-find-actions">
          <button
            aria-label="Previous match"
            class="table-find-button"
            disabled={isSingleMatch()}
            onClick={(): void => {
              properties.onStep(-1);
            }}
            title="Previous match (Shift+Enter)"
            type="button"
          >
            <StepIcon previous />
          </button>
          <button
            aria-label="Next match"
            class="table-find-button"
            disabled={isSingleMatch()}
            onClick={(): void => {
              properties.onStep(1);
            }}
            title="Next match (Enter)"
            type="button"
          >
            <StepIcon previous={false} />
          </button>
          <button
            aria-label="Close find"
            class="table-find-button"
            onClick={(): void => {
              properties.onClose();
            }}
            title="Close find (Esc)"
            type="button"
          >
            <CloseIcon size={14} />
          </button>
        </span>
      </div>
    );
  };

export default TableFindBar;
