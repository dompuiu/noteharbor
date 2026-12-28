/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Component markup and controller setup keep the DOM contract and handlers together. */
import { For, Show, createEffect } from "solid-js";
import { type JSX, Portal } from "@solidjs/web";
import HighlightMatch from "./highlight-match";
import ariaBoolean from "../lib/aria";
import tagsModule from "../lib/tags";

interface FloatingListPosition {
  readonly bottom?: number;
  readonly left: number;
  readonly maxHeight: number;
  readonly top?: number;
  readonly width: number;
}

interface TagsFilterOptionBaseProperties {
  readonly highlightedIndex: number;
  readonly onHighlight: (index: number) => void;
  readonly onPick: (entry?: string) => void;
  readonly scrollOptionIntoView: (element?: LockedHTMLElement | null) => void;
}

interface TagsFilterTagOptionProperties extends TagsFilterOptionBaseProperties {
  readonly count: number;
  readonly index: number;
  readonly suggestionTotal: number | undefined;
  readonly tag: string;
  readonly trimmed: string;
}

interface TagsFilterCreateOptionProperties extends TagsFilterOptionBaseProperties {
  readonly index: number;
  readonly trimmed: string;
}

interface TagsFilterDropdownProperties {
  readonly dropdownId: string;
  readonly dropdownReference: { current?: LockedHTMLDivElement };
  readonly filtered: readonly string[];
  readonly highlighted: number;
  readonly navList: readonly string[];
  readonly onHighlight: (index: number) => void;
  readonly onPick: (entry?: string) => void;
  readonly position: FloatingListPosition | undefined;
  readonly scrollOptionIntoView: (element?: LockedHTMLElement | null) => void;
  readonly showCreate: boolean;
  readonly suggestionCounts: Readonly<Record<string, number>> | undefined;
  readonly suggestionTotal: number | undefined;
  readonly trimmed: string;
}

const { tagKey } = tagsModule,
  resolveDropdownStyle = function resolveDropdownStyle(
    position: FloatingListPosition,
  ): JSX.CSSProperties {
    const style: JSX.CSSProperties = {
      left: `${position.left}px`,
      "max-height": `${position.maxHeight}px`,
      width: `${position.width}px`,
    };
    if (position.top !== undefined) {
      style.top = `${position.top}px`;
    }
    if (position.bottom !== undefined) {
      style.bottom = `${position.bottom}px`;
    }
    return style;
  },
  scrollHighlightedOption = function scrollHighlightedOption(
    isHighlighted: () => boolean,
    element: () => LockedHTMLButtonElement | undefined,
    scrollOptionIntoView: () => (element?: LockedHTMLElement | null) => void,
  ): void {
    createEffect(isHighlighted, (highlighted) => {
      if (highlighted) {
        scrollOptionIntoView()(element());
      }
    });
  },
  TagsFilterTagOption = function TagsFilterTagOption(
    properties: TagsFilterTagOptionProperties,
  ): JSX.Element {
    const optionState: { element?: LockedHTMLButtonElement } = {},
      isHighlighted = (): boolean =>
        properties.index === properties.highlightedIndex;
    scrollHighlightedOption(
      isHighlighted,
      (): LockedHTMLButtonElement | undefined => optionState.element,
      () => properties.scrollOptionIntoView,
    );
    return (
      <button
        aria-selected={ariaBoolean(isHighlighted())}
        class={["tags-filter-option", { "is-highlighted": isHighlighted() }]}
        onClick={(): void => {
          properties.onPick(properties.tag);
        }}
        onMouseEnter={(): void => {
          properties.onHighlight(properties.index);
        }}
        ref={(element: LockedHTMLButtonElement | null): void => {
          optionState.element = element ?? undefined;
        }}
        role="option"
        type="button"
      >
        <HighlightMatch query={properties.trimmed} text={properties.tag} />
        <Show
          when={
            properties.count > 0 &&
            properties.suggestionTotal !== undefined &&
            properties.suggestionTotal > 0
          }
        >
          <span class="tags-filter-option-count">
            {properties.count}/{properties.suggestionTotal}
          </span>
        </Show>
      </button>
    );
  },
  TagsFilterCreateOption = function TagsFilterCreateOption(
    properties: TagsFilterCreateOptionProperties,
  ): JSX.Element {
    const optionState: { element?: LockedHTMLButtonElement } = {},
      isHighlighted = (): boolean =>
        properties.index === properties.highlightedIndex;
    scrollHighlightedOption(
      isHighlighted,
      (): LockedHTMLButtonElement | undefined => optionState.element,
      () => properties.scrollOptionIntoView,
    );
    return (
      <button
        aria-selected={ariaBoolean(isHighlighted())}
        class={[
          "tags-filter-option tags-filter-option--create",
          { "is-highlighted": isHighlighted() },
        ]}
        onClick={(): void => {
          properties.onPick(`__create:${properties.trimmed}`);
        }}
        onMouseEnter={(): void => {
          properties.onHighlight(properties.index);
        }}
        ref={(element: LockedHTMLButtonElement | null): void => {
          optionState.element = element ?? undefined;
        }}
        role="option"
        type="button"
      >
        + Create “{properties.trimmed}”
      </button>
    );
  },
  TagsFilterDropdownContent = function TagsFilterDropdownContent(
    properties: TagsFilterDropdownProperties,
  ): JSX.Element {
    return (
      <>
        <For each={properties.filtered}>
          {(tag) => {
            const option = (
              <TagsFilterTagOption
                count={properties.suggestionCounts?.[tagKey(tag)] ?? 0}
                highlightedIndex={properties.highlighted}
                index={properties.navList.indexOf(tag)}
                onHighlight={properties.onHighlight}
                onPick={properties.onPick}
                scrollOptionIntoView={properties.scrollOptionIntoView}
                suggestionTotal={properties.suggestionTotal}
                tag={tag}
                trimmed={properties.trimmed}
              />
            );
            return option;
          }}
        </For>
        <Show when={properties.showCreate}>
          <TagsFilterCreateOption
            highlightedIndex={properties.highlighted}
            index={properties.filtered.length}
            onHighlight={properties.onHighlight}
            onPick={properties.onPick}
            scrollOptionIntoView={properties.scrollOptionIntoView}
            trimmed={properties.trimmed}
          />
        </Show>
        <Show when={properties.filtered.length === 0 && !properties.showCreate}>
          <div
            class="muted"
            style={{ "font-size": "0.82rem", padding: "6px 8px" }}
          >
            No matches.
          </div>
        </Show>
      </>
    );
  },
  TagsFilterDropdown = function TagsFilterDropdown(
    properties: TagsFilterDropdownProperties,
  ): JSX.Element {
    return (
      <Show when={properties.position}>
        {(position) => {
          const dropdown = (
            <Portal mount={document.body}>
              <div
                aria-label="Tag suggestions"
                class="tags-filter-dropdown"
                id={properties.dropdownId}
                ref={(element: LockedHTMLDivElement | null): void => {
                  properties.dropdownReference.current = element ?? undefined;
                }}
                role="listbox"
                style={resolveDropdownStyle(position())}
              >
                <TagsFilterDropdownContent {...properties} />
              </div>
            </Portal>
          );
          return dropdown;
        }}
      </Show>
    );
  };

export default TagsFilterDropdown;
