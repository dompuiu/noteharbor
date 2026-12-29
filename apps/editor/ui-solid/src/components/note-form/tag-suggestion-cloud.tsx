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

const isSuggestionMatch = function isSuggestionMatch(
    tag: string,
    selectedKeys: Readonly<ReadonlySet<string>>,
    searchValue: string,
  ): boolean {
    const tagKey = tag.toLowerCase();
    if (selectedKeys.has(tagKey)) {
      return false;
    }
    return searchValue.length === 0 || tagKey.includes(searchValue);
  },
  resolveTagSuggestionItems = function resolveTagSuggestionItems(
    properties: TagSuggestionProperties,
  ): readonly string[] {
    const limit = properties.limit ?? DEFAULT_SUGGESTION_LIMIT,
      query = properties.query ?? "",
      selectedKeys = new Set(
        (properties.selected ?? []).map((tag) => tag.toLowerCase()),
      ),
      searchValue = query.trim().toLowerCase(),
      vocabulary = properties.vocabulary ?? [],
      matches = vocabulary.filter((tag) =>
        isSuggestionMatch(tag, selectedKeys, searchValue),
      );
    return matches.slice(0, limit);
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
