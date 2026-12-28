import { For, Show, createMemo } from "solid-js";
import DEFAULT_SUGGESTION_LIMIT from "../../lib/tag-suggestions";
import type { JSX } from "@solidjs/web";

interface TagSuggestionProperties {
  readonly limit?: number;
  readonly onSelect: (tag: string) => void;
  readonly query?: string;
  readonly selected?: readonly string[];
  readonly vocabulary?: readonly string[];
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
  TagSuggestionButton = function TagSuggestionButton(properties: {
    readonly onSelect: (tag: string) => void;
    readonly tag: string;
  }): JSX.Element {
    return (
      <button
        class="suggestion-tag table-filter-chip"
        onClick={(): void => {
          properties.onSelect(properties.tag);
        }}
        type="button"
      >
        {properties.tag}
      </button>
    );
  },
  TagSuggestionCloud = function TagSuggestionCloud(
    properties: TagSuggestionProperties,
  ): JSX.Element {
    const items = createMemo(() => resolveTagSuggestionItems(properties));
    return (
      <Show when={items().length > 0}>
        <div class="suggestion-cloud">
          <For each={items()}>
            {(tag) => {
              const button = (
                <TagSuggestionButton onSelect={properties.onSelect} tag={tag} />
              );
              return button;
            }}
          </For>
        </div>
      </Show>
    );
  };

export default TagSuggestionCloud;
