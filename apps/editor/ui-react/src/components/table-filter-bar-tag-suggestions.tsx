import type { JSX, ReactPortal } from "react";
import type TableFilterBarTypes from "./table-filter-bar.types";
import { createPortal } from "react-dom";
import listboxChromeModule from "../lib/listbox-chrome";
import tableFilterBarHelpersModule from "./table-filter-bar-helpers";
import tagsFieldModule from "./tags-field";

type TagSuggestionPosition = TableFilterBarTypes["tagSuggestionPosition"];

interface TagSuggestionOptionProperties {
  readonly highlighted: boolean;
  readonly index: number;
  readonly onHighlight: (index: number) => void;
  readonly onPick: (tag: string) => void;
  readonly scrollOptionIntoView: (
    element: LockedHTMLElement | null | undefined,
  ) => void;
  readonly tag: string;
  readonly trimmedTagDraft: string;
}

interface TagSuggestionDropdownProperties {
  readonly onHighlight: (index: number) => void;
  readonly onPick: (tag: string) => void;
  readonly popoverClassName: string;
  readonly scrollOptionIntoView: (
    element: LockedHTMLElement | null | undefined,
  ) => void;
  readonly tagMatches: readonly string[];
  readonly tagSuggestionIndex: number;
  readonly tagSuggestionListRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly trimmedTagDraft: string;
  readonly visibleTagSuggestionPosition: TagSuggestionPosition | undefined;
}

const { HighlightMatch } = tagsFieldModule,
  { highlightedClassName, optionRefFor } = listboxChromeModule,
  { popoverExtraClassName } = tableFilterBarHelpersModule,
  TagSuggestionOption = function TagSuggestionOption({
    highlighted,
    index,
    onHighlight,
    onPick,
    scrollOptionIntoView,
    tag,
    trimmedTagDraft,
  }: TagSuggestionOptionProperties): JSX.Element {
    return (
      <button
        aria-selected={highlighted}
        className={`tags-filter-option${highlightedClassName(highlighted)}`}
        onClick={() => {
          onPick(tag);
        }}
        onMouseDown={(
          event: LockedReactMouseEvent<LockedHTMLButtonElement>,
        ) => {
          event.preventDefault();
        }}
        onMouseEnter={() => {
          onHighlight(index);
        }}
        ref={optionRefFor(highlighted, scrollOptionIntoView)}
        role="option"
        type="button"
      >
        <HighlightMatch query={trimmedTagDraft} text={tag} />
      </button>
    );
  },
  TagSuggestionDropdown = function TagSuggestionDropdown({
    onHighlight,
    onPick,
    popoverClassName,
    scrollOptionIntoView,
    tagMatches,
    tagSuggestionIndex,
    tagSuggestionListRef,
    trimmedTagDraft,
    visibleTagSuggestionPosition,
  }: TagSuggestionDropdownProperties): ReactPortal {
    return createPortal(
      <div
        aria-label="Tag suggestions"
        className={`tags-filter-dropdown${popoverExtraClassName(popoverClassName)}`}
        id="table-filter-tag-suggestions"
        ref={(element: LockedHTMLDivElement | null): void => {
          Reflect.set(tagSuggestionListRef, "current", element);
        }}
        role="listbox"
        style={{
          left: visibleTagSuggestionPosition?.left,
          top: visibleTagSuggestionPosition?.top,
          width: visibleTagSuggestionPosition?.width,
        }}
      >
        {tagMatches.map((tag, index) => {
          const returnValue = (
            <TagSuggestionOption
              highlighted={index === tagSuggestionIndex}
              index={index}
              key={tag}
              onHighlight={onHighlight}
              onPick={onPick}
              scrollOptionIntoView={scrollOptionIntoView}
              tag={tag}
              trimmedTagDraft={trimmedTagDraft}
            />
          );
          return returnValue;
        })}
        {tagMatches.length === 0 && (
          <div
            className="muted"
            style={{ fontSize: "0.82rem", padding: "6px 8px" }}
          >
            No matching tags.
          </div>
        )}
      </div>,
      document.body,
    );
  };

export default TagSuggestionDropdown;
