import { useMemo } from "react";

interface TagSuggestionProps {
  limit?: number;
  onSelect: (tag: string) => void;
  query?: string;
  selected?: string[];
  vocabulary?: string[];
}

export function TagSuggestionCloud({
  limit = 16,
  onSelect,
  query = "",
  selected = [],
  vocabulary = [],
}: TagSuggestionProps) {
  const items = useMemo(() => {
    const selectedKeys = new Set(selected.map((tag) => tag.toLowerCase()));
    const searchValue = query.trim().toLowerCase();
    return vocabulary
      .filter(
        (tag) =>
          !selectedKeys.has(tag.toLowerCase()) &&
          (!searchValue || tag.toLowerCase().includes(searchValue)),
      )
      .slice(0, limit);
  }, [limit, query, selected, vocabulary]);

  if (items.length === 0) {
    return null;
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
}
