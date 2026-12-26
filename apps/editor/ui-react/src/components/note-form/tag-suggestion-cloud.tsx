"use no memo";

import DEFAULT_SUGGESTION_LIMIT from "../../lib/tag-suggestions";
import type { JSX } from "react";

interface TagSuggestionProperties {
  readonly limit?: number;
  readonly onSelect: (tag: string) => void;
  readonly query?: string;
  readonly selected?: readonly string[];
  readonly vocabulary?: readonly string[];
}

interface TagSuggestionButtonProperties {
  readonly onSelect: (tag: string) => void;
  readonly tag: string;
}

const resolveTagSuggestionItems = function resolveTagSuggestionItems(
    properties: TagSuggestionProperties,
  ): readonly string[] {
    const limit = properties.limit ?? DEFAULT_SUGGESTION_LIMIT,
      query = properties.query ?? "",
      selected = properties.selected ?? [],
      vocabulary = properties.vocabulary ?? [],
      selectedKeys = new Set(selected.map((tag) => tag.toLowerCase())),
      searchValue = query.trim().toLowerCase();
    return vocabulary
      .filter((tag) => {
        const returnValue =
          !selectedKeys.has(tag.toLowerCase()) &&
          (!searchValue || tag.toLowerCase().includes(searchValue));
        return returnValue;
      })
      .slice(0, limit);
  },
  TagSuggestionButton = function TagSuggestionButton(
    properties: TagSuggestionButtonProperties,
  ): JSX.Element {
    return (
      <button
        className="suggestion-tag table-filter-chip"
        onClick={(): void => {
          properties.onSelect(properties.tag);
        }}
        type="button"
      >
        {properties.tag}
      </button>
    );
  },
  collectTagSuggestionButtons = function collectTagSuggestionButtons(
    items: readonly string[],
    onSelect: (tag: string) => void,
  ): readonly JSX.Element[] {
    return items.map((tag) => {
      const returnValue = (
        <TagSuggestionButton key={tag} onSelect={onSelect} tag={tag} />
      );
      return returnValue;
    });
  },
  TagSuggestionCloud = function TagSuggestionCloud(
    properties: TagSuggestionProperties,
  ): JSX.Element | undefined {
    const items = resolveTagSuggestionItems(properties);
    if (items.length === 0) {
      return undefined;
    }
    return (
      <div className="suggestion-cloud">
        {collectTagSuggestionButtons(items, properties.onSelect)}
      </div>
    );
  };

export default TagSuggestionCloud;
