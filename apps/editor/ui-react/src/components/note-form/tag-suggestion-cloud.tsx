import DEFAULT_SUGGESTION_LIMIT from "../../lib/tag-suggestions";

interface TagSuggestionProps {
  limit?: number;
  onSelect: (tag: string) => void;
  query?: string;
  selected?: string[];
  vocabulary?: string[];
}

const TagSuggestionCloud = function TagSuggestionCloud({
  limit = DEFAULT_SUGGESTION_LIMIT,
  onSelect,
  query = "",
  selected = [],
  vocabulary = [],
}: TagSuggestionProps) {
  const selectedKeys = new Set(selected.map((tag) => tag.toLowerCase())),
    searchValue = query.trim().toLowerCase(),
    items = vocabulary
      .filter(
        (tag) =>
          !selectedKeys.has(tag.toLowerCase()) &&
          (!searchValue || tag.toLowerCase().includes(searchValue)),
      )
      .slice(0, limit);

  if (items.length === 0) {
    return undefined;
  }

  return (
    <div className="suggestion-cloud">
      {items.map((tag) => (
        <button
          className="suggestion-tag table-filter-chip"
          key={tag}
          onClick={() => onSelect(tag)}
          type="button"
        >
          {tag}
        </button>
      ))}
    </div>
  );
};

export default TagSuggestionCloud;
