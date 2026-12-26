"use no memo";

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

interface OptionActionHandlers {
  readonly onClick: () => void;
  readonly onMouseEnter: () => void;
}

interface OptionButtonProperties {
  readonly children: LockedReactNode;
  readonly optionClassName: string;
  readonly handlers: OptionActionHandlers;
  readonly highlighted: boolean;
  readonly scrollOptionIntoView: (
    element: LockedHTMLElement | null | undefined,
  ) => void;
}

interface TagsFilterOptionCountProperties {
  readonly properties: TagsFilterOptionProperties;
}

interface TagsFilterOptionListProperties {
  readonly properties: TagsFilterDropdownProperties;
}

interface TagsFilterDropdownContentProperties {
  readonly properties: TagsFilterDropdownProperties;
}

const { highlightedClassName, optionRefFor } = listboxChromeModule,
  { tagKey } = tagsModule,
  createCreateOptionHandlers = function createCreateOptionHandlers(
    properties: TagsFilterCreateOptionProperties,
  ): OptionActionHandlers {
    return {
      onClick: (): void => {
        properties.onPick(`__create:${properties.trimmed}`);
      },
      onMouseEnter: (): void => {
        properties.onHighlight(properties.filteredLength);
      },
    };
  },
  createTagOptionHandlers = function createTagOptionHandlers(
    properties: TagsFilterOptionProperties,
    index: number,
  ): OptionActionHandlers {
    return {
      onClick: (): void => {
        properties.onPick(properties.tag);
      },
      onMouseEnter: (): void => {
        properties.onHighlight(index);
      },
    };
  },
  TagsFilterOptionButton = function TagsFilterOptionButton(
    properties: OptionButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-selected={properties.highlighted}
        className={properties.optionClassName}
        {...properties.handlers}
        ref={optionRefFor(
          properties.highlighted,
          properties.scrollOptionIntoView,
        )}
        role="option"
        type="button"
      >
        {properties.children}
      </button>
    );
  },
  TagsFilterOptionCount = function TagsFilterOptionCount(
    properties: TagsFilterOptionCountProperties,
  ): JSX.Element | undefined {
    const option = properties.properties;
    if (
      option.count <= 0 ||
      option.suggestionTotal === undefined ||
      option.suggestionTotal === 0
    ) {
      return undefined;
    }
    return (
      <span className="tags-filter-option-count">
        {option.count}/{option.suggestionTotal}
      </span>
    );
  },
  TagsFilterCreateOption = function TagsFilterCreateOption(
    properties: TagsFilterCreateOptionProperties,
  ): JSX.Element {
    const isHighlighted = properties.highlighted === properties.filteredLength;
    return (
      <TagsFilterOptionButton
        optionClassName={`tags-filter-option tags-filter-option--create${highlightedClassName(isHighlighted)}`}
        handlers={createCreateOptionHandlers(properties)}
        highlighted={isHighlighted}
        scrollOptionIntoView={properties.scrollOptionIntoView}
      >
        + Create “{properties.trimmed}”
      </TagsFilterOptionButton>
    );
  },
  TagsFilterOption = function TagsFilterOption(
    properties: TagsFilterOptionProperties,
  ): JSX.Element {
    const index = properties.navList.indexOf(properties.tag),
      isHighlighted = index === properties.highlighted;
    return (
      <TagsFilterOptionButton
        optionClassName={`tags-filter-option${highlightedClassName(isHighlighted)}`}
        handlers={createTagOptionHandlers(properties, index)}
        highlighted={isHighlighted}
        scrollOptionIntoView={properties.scrollOptionIntoView}
      >
        <HighlightMatch text={properties.tag} query={properties.trimmed} />
        <TagsFilterOptionCount properties={properties} />
      </TagsFilterOptionButton>
    );
  },
  renderTagsFilterOption = function renderTagsFilterOption(
    dropdown: TagsFilterDropdownProperties,
    tag: string,
  ): JSX.Element {
    return (
      <TagsFilterOption
        count={dropdown.suggestionCounts?.[tagKey(tag)] ?? 0}
        highlighted={dropdown.highlighted}
        key={tag}
        navList={dropdown.navList}
        onHighlight={dropdown.onHighlight}
        onPick={dropdown.onPick}
        scrollOptionIntoView={dropdown.scrollOptionIntoView}
        suggestionTotal={dropdown.suggestionTotal}
        tag={tag}
        trimmed={dropdown.trimmed}
      />
    );
  },
  createOptionMapper = function createOptionMapper(
    dropdown: TagsFilterDropdownProperties,
  ): (tag: string) => JSX.Element {
    return (tag: string): JSX.Element => renderTagsFilterOption(dropdown, tag);
  },
  TagsFilterOptionList = function TagsFilterOptionList(
    properties: TagsFilterOptionListProperties,
  ): JSX.Element[] {
    return properties.properties.filtered.map(
      createOptionMapper(properties.properties),
    );
  },
  TagsFilterNoMatches = function TagsFilterNoMatches(): JSX.Element {
    return (
      <div
        className="muted"
        style={{ fontSize: "0.82rem", padding: "6px 8px" }}
      >
        No matches.
      </div>
    );
  },
  TagsFilterCreateOptionFor = function TagsFilterCreateOptionFor(
    properties: TagsFilterDropdownContentProperties,
  ): JSX.Element | undefined {
    const dropdown = properties.properties;
    if (!dropdown.showCreate) {
      return undefined;
    }
    return (
      <TagsFilterCreateOption
        filteredLength={dropdown.filtered.length}
        highlighted={dropdown.highlighted}
        onHighlight={dropdown.onHighlight}
        onPick={dropdown.onPick}
        scrollOptionIntoView={dropdown.scrollOptionIntoView}
        trimmed={dropdown.trimmed}
      />
    );
  },
  TagsFilterDropdownContent = function TagsFilterDropdownContent(
    properties: TagsFilterDropdownContentProperties,
  ): JSX.Element {
    const dropdown = properties.properties;
    return (
      <>
        <TagsFilterOptionList properties={dropdown} />
        <TagsFilterCreateOptionFor properties={dropdown} />
        {dropdown.filtered.length === 0 && !dropdown.showCreate && (
          <TagsFilterNoMatches />
        )}
      </>
    );
  },
  dropdownReferenceSetter = function dropdownReferenceSetter(
    properties: TagsFilterDropdownProperties,
  ): (element: LockedHTMLDivElement | null) => void {
    return (element: LockedHTMLDivElement | null): void => {
      Reflect.set(properties.dropdownRef, "current", element);
    };
  },
  TagsFilterDropdown = function TagsFilterDropdown(
    properties: TagsFilterDropdownProperties,
  ): ReactPortal {
    const position = properties.getPosition();
    return createPortal(
      <div
        aria-label="Tag suggestions"
        className="tags-filter-dropdown"
        id={properties.dropdownId}
        ref={dropdownReferenceSetter(properties)}
        role="listbox"
        style={position}
      >
        <TagsFilterDropdownContent properties={properties} />
      </div>,
      document.body,
    );
  };

export default TagsFilterDropdown;
