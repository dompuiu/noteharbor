import DEFAULT_SUGGESTION_LIMIT from "../../lib/tag-suggestions";
import type { JSX } from "react";

interface TagSuggestionProperties {
  readonly limit?: number;
  readonly onSelect: (tag: string) => void;
  readonly query?: string;
  readonly selected?: readonly string[];
  readonly vocabulary?: readonly string[];
}

const TagSuggestionCloud = function TagSuggestionCloud({
  limit = DEFAULT_SUGGESTION_LIMIT,
  onSelect,
  query = "",
  selected = [],
  vocabulary = [],
}: TagSuggestionProperties): JSX.Element | undefined {
  const selectedKeys = new Set(selected.map((tag) => tag.toLowerCase())),
    searchValue = query.trim().toLowerCase(),
    items = vocabulary
      .filter((tag) => {
        const returnValue =
          !selectedKeys.has(tag.toLowerCase()) &&
          (!searchValue || tag.toLowerCase().includes(searchValue));
        return returnValue;
      })
      .slice(0, limit);

  if (items.length === 0) {
    return undefined;
  }

  return (
    <div className="suggestion-cloud">
      {items.map((tag) => {
        const returnValue = (
          <button
            className="suggestion-tag table-filter-chip"
            key={tag}
            onClick={() => {
              onSelect(tag);
            }}
            type="button"
          >
            {tag}
          </button>
        );
        return returnValue;
      })}
    </div>
  );
};

export default TagSuggestionCloud;
