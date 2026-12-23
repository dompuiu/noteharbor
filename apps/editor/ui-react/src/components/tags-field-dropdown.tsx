import type { CSSProperties, JSX, ReactPortal } from "react";
import HighlightMatch from "./highlight-match";
import { createPortal } from "react-dom";
import listboxChromeModule from "../lib/listbox-chrome";
import tagsModule from "../lib/tags";

interface TagsFilterCreateOptionProperties {
  readonly filteredLength: number;
  readonly highlighted: number;
  readonly onHighlight: (index: number) => void;
  readonly onPick: (entry?: string) => void;
  readonly scrollOptionIntoView: (
    element: LockedHTMLElement | null | undefined,
  ) => void;
  readonly trimmed: string;
}

interface TagsFilterOptionProperties {
  readonly count: number;
  readonly highlighted: number;
  readonly navList: readonly string[];
  readonly onHighlight: (index: number) => void;
  readonly onPick: (entry?: string) => void;
  readonly scrollOptionIntoView: (
    element: LockedHTMLElement | null | undefined,
  ) => void;
  readonly suggestionTotal: number | undefined;
  readonly tag: string;
  readonly trimmed: string;
}

interface TagsFilterDropdownProperties {
  readonly dropdownId: string;
  readonly dropdownRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly filtered: readonly string[];
  readonly highlighted: number;
  readonly navList: readonly string[];
  readonly onHighlight: (index: number) => void;
  readonly onPick: (entry?: string) => void;
  readonly getPosition: () => CSSProperties | undefined;
  readonly scrollOptionIntoView: (
    element: LockedHTMLElement | null | undefined,
  ) => void;
  readonly showCreate: boolean;
  readonly suggestionCounts: Readonly<Record<string, number>> | undefined;
  readonly suggestionTotal: number | undefined;
  readonly trimmed: string;
}

const { highlightedClassName, optionRefFor } = listboxChromeModule,
  { tagKey } = tagsModule,
  TagsFilterCreateOption = function TagsFilterCreateOption({
    filteredLength,
    highlighted,
    onHighlight,
    onPick,
    scrollOptionIntoView,
    trimmed,
  }: TagsFilterCreateOptionProperties): JSX.Element {
    const isHighlighted = highlighted === filteredLength;
    return (
      <button
        aria-selected={isHighlighted}
        className={`tags-filter-option tags-filter-option--create${highlightedClassName(isHighlighted)}`}
        onClick={() => {
          onPick(`__create:${trimmed}`);
        }}
        onMouseEnter={() => {
          onHighlight(filteredLength);
        }}
        ref={optionRefFor(isHighlighted, scrollOptionIntoView)}
        role="option"
        type="button"
      >
        + Create “{trimmed}”
      </button>
    );
  },
  TagsFilterOption = function TagsFilterOption({
    count,
    highlighted,
    navList,
    onHighlight,
    onPick,
    scrollOptionIntoView,
    suggestionTotal,
    tag,
    trimmed,
  }: TagsFilterOptionProperties): JSX.Element {
    const index = navList.indexOf(tag),
      isHighlighted = index === highlighted;
    return (
      <button
        aria-selected={isHighlighted}
        className={`tags-filter-option${highlightedClassName(isHighlighted)}`}
        onClick={() => {
          onPick(tag);
        }}
        onMouseEnter={() => {
          onHighlight(index);
        }}
        ref={optionRefFor(isHighlighted, scrollOptionIntoView)}
        role="option"
        type="button"
      >
        <HighlightMatch text={tag} query={trimmed} />
        {Boolean(count > 0 && suggestionTotal) && (
          <span className="tags-filter-option-count">
            {count}/{suggestionTotal}
          </span>
        )}
      </button>
    );
  },
  TagsFilterDropdown = function TagsFilterDropdown({
    dropdownId,
    dropdownRef,
    filtered,
    highlighted,
    navList,
    getPosition,
    onHighlight,
    onPick,
    scrollOptionIntoView,
    showCreate,
    suggestionCounts,
    suggestionTotal,
    trimmed,
  }: TagsFilterDropdownProperties): ReactPortal {
    const position = getPosition();
    return createPortal(
      <div
        aria-label="Tag suggestions"
        className="tags-filter-dropdown"
        id={dropdownId}
        ref={(element: LockedHTMLDivElement | null): void => {
          Reflect.set(dropdownRef, "current", element);
        }}
        role="listbox"
        style={position}
      >
        {filtered.map((tag) => {
          const returnValue = (
            <TagsFilterOption
              count={suggestionCounts?.[tagKey(tag)] ?? 0}
              highlighted={highlighted}
              key={tag}
              navList={navList}
              onHighlight={onHighlight}
              onPick={onPick}
              scrollOptionIntoView={scrollOptionIntoView}
              suggestionTotal={suggestionTotal}
              tag={tag}
              trimmed={trimmed}
            />
          );
          return returnValue;
        })}
        {showCreate && (
          <TagsFilterCreateOption
            filteredLength={filtered.length}
            highlighted={highlighted}
            onHighlight={onHighlight}
            onPick={onPick}
            scrollOptionIntoView={scrollOptionIntoView}
            trimmed={trimmed}
          />
        )}
        {filtered.length === 0 && !showCreate && (
          <div
            className="muted"
            style={{ fontSize: "0.82rem", padding: "6px 8px" }}
          >
            No matches.
          </div>
        )}
      </div>,
      document.body,
    );
  };

export default TagsFilterDropdown;
