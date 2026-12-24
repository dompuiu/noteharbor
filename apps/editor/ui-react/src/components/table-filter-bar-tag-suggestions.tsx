import type { ComponentProps, JSX, ReactPortal } from "react";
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

interface TagSuggestionOptionItemProperties {
  readonly index: number;
  readonly properties: TagSuggestionDropdownProperties;
  readonly tag: string;
}

interface TagSuggestionListProperties {
  readonly properties: TagSuggestionDropdownProperties;
}

interface TagSuggestionEmptyProperties {
  readonly tagMatches: readonly string[];
}

type TagOptionAttributes = Omit<
  ComponentProps<"button">,
  "children" | "className"
>;

const { HighlightMatch } = tagsFieldModule,
  { highlightedClassName, optionRefFor } = listboxChromeModule,
  { popoverExtraClassName } = tableFilterBarHelpersModule,
  createOptionMouseDownHandler = function createOptionMouseDownHandler() {
    return (event: LockedReactMouseEvent<LockedHTMLButtonElement>): void => {
      event.preventDefault();
    };
  },
  createOptionPickHandler = function createOptionPickHandler(
    tag: string,
    onPick: (tag: string) => void,
  ) {
    return (): void => {
      onPick(tag);
    };
  },
  createOptionHighlightHandler = function createOptionHighlightHandler(
    index: number,
    onHighlight: (index: number) => void,
  ) {
    return (): void => {
      onHighlight(index);
    };
  },
  tagOptionAttributes = function tagOptionAttributes(
    properties: TagSuggestionOptionProperties,
  ): TagOptionAttributes {
    return {
      "aria-selected": properties.highlighted,
      onClick: createOptionPickHandler(properties.tag, properties.onPick),
      onMouseDown: createOptionMouseDownHandler(),
      onMouseEnter: createOptionHighlightHandler(
        properties.index,
        properties.onHighlight,
      ),
      ref: optionRefFor(
        properties.highlighted,
        properties.scrollOptionIntoView,
      ),
      role: "option",
    };
  },
  TagSuggestionOption = function TagSuggestionOption(
    properties: TagSuggestionOptionProperties,
  ): JSX.Element {
    const attributes = tagOptionAttributes(properties);
    return (
      <button
        {...attributes}
        className={`tags-filter-option${highlightedClassName(properties.highlighted)}`}
        type="button"
      >
        <HighlightMatch
          query={properties.trimmedTagDraft}
          text={properties.tag}
        />
      </button>
    );
  },
  tagOptionItemProperties = function tagOptionItemProperties(
    properties: TagSuggestionDropdownProperties,
    tag: string,
    index: number,
  ): TagSuggestionOptionProperties {
    return {
      highlighted: index === properties.tagSuggestionIndex,
      index,
      onHighlight: properties.onHighlight,
      onPick: properties.onPick,
      scrollOptionIntoView: properties.scrollOptionIntoView,
      tag,
      trimmedTagDraft: properties.trimmedTagDraft,
    };
  },
  TagSuggestionOptionItem = function TagSuggestionOptionItem({
    index,
    properties,
    tag,
  }: TagSuggestionOptionItemProperties): JSX.Element {
    return (
      <TagSuggestionOption
        {...tagOptionItemProperties(properties, tag, index)}
      />
    );
  },
  TagSuggestionEmpty = function TagSuggestionEmpty({
    tagMatches,
  }: TagSuggestionEmptyProperties): JSX.Element | undefined {
    if (tagMatches.length > 0) {
      return undefined;
    }
    return (
      <div
        className="muted"
        style={{ fontSize: "0.82rem", padding: "6px 8px" }}
      >
        No matching tags.
      </div>
    );
  },
  TagSuggestionList = function TagSuggestionList({
    properties,
  }: TagSuggestionListProperties): JSX.Element {
    return (
      <>
        {properties.tagMatches.map((tag, index) => {
          const returnValue = (
            <TagSuggestionOptionItem
              index={index}
              key={tag}
              properties={properties}
              tag={tag}
            />
          );
          return returnValue;
        })}
        <TagSuggestionEmpty tagMatches={properties.tagMatches} />
      </>
    );
  },
  tagDropdownStyle = function tagDropdownStyle(
    position: TagSuggestionPosition | undefined,
  ): ComponentProps<"div">["style"] {
    return {
      left: position?.left,
      top: position?.top,
      width: position?.width,
    };
  },
  createTagListReferenceSetter = function createTagListReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): (element: LockedHTMLDivElement | null) => void {
    return (element): void => {
      Reflect.set(reference, "current", element);
    };
  },
  TagSuggestionDropdown = function TagSuggestionDropdown(
    properties: TagSuggestionDropdownProperties,
  ): ReactPortal {
    return createPortal(
      <div
        aria-label="Tag suggestions"
        className={`tags-filter-dropdown${popoverExtraClassName(properties.popoverClassName)}`}
        id="table-filter-tag-suggestions"
        ref={createTagListReferenceSetter(properties.tagSuggestionListRef)}
        role="listbox"
        style={tagDropdownStyle(properties.visibleTagSuggestionPosition)}
      >
        <TagSuggestionList properties={properties} />
      </div>,
      document.body,
    );
  };

export default TagSuggestionDropdown;
