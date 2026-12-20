import { useEffect, useMemo, useRef, useState } from "react";
import { noteThumbnailPath } from "../lib/tableCells";
import type { Note } from "../types/domain";

interface PositionPickerProps {
  notes: Note[];
  onSelect: (id: number) => void;
  selectedId: number | undefined;
}

const PositionPicker = function PositionPicker({
  notes,
  onSelect,
  selectedId,
}: PositionPickerProps) {
  const filterLabel = "Filter by denomination or catalog number",
    [filter, setFilter] = useState(""),
    listRef = useRef<HTMLDivElement>(null),
    selectedButtonRef = useRef<HTMLButtonElement | null>(null),
    hasAutoScrolledRef = useRef(false),
    filteredNotes = useMemo(() => {
      const term = filter.trim().toLowerCase();
      if (!term) {
        return notes;
      }
      return notes.filter((note) => {
        const denom = (note.denomination ?? "").toLowerCase(),
          catalog = (note.catalog_number ?? "").toLowerCase();
        return denom.includes(term) || catalog.includes(term);
      });
    }, [notes, filter]);

  useEffect(() => {
    const listElement = listRef.current,
      selectedElement = selectedButtonRef.current;

    if (
      hasAutoScrolledRef.current ||
      !selectedId ||
      !listElement ||
      !selectedElement
    ) {
      return;
    }

    {
      const listRect = listElement.getBoundingClientRect(),
        selectedRect = selectedElement.getBoundingClientRect();

      if (selectedRect.top < listRect.top) {
        listElement.scrollTop -= listRect.top - selectedRect.top;
      } else if (selectedRect.bottom > listRect.bottom) {
        listElement.scrollTop += selectedRect.bottom - listRect.bottom;
      }
    }

    hasAutoScrolledRef.current = true;
  }, [selectedId]);

  let content;
  if (filteredNotes.length === 0) {
    content = <p className="muted position-picker-empty">No notes match.</p>;
  } else {
    content = filteredNotes.map((note) => {
      const thumb: string | undefined = noteThumbnailPath(note),
        isSelected = note.id === selectedId;
      let resolvedClassName, resolvedRef, content;
      if (isSelected) {
        resolvedClassName = " is-selected";
      } else {
        resolvedClassName = "";
      }

      if (isSelected) {
        resolvedRef = selectedButtonRef;
      } else {
        resolvedRef = undefined;
      }

      if (thumb) {
        content = <img alt="" src={thumb} />;
      } else {
        content = <span aria-hidden="true">—</span>;
      }
      return (
        <button
          className={`position-picker-item${resolvedClassName}`}
          key={note.id}
          onClick={() => onSelect(note.id)}
          ref={resolvedRef}
          type="button"
        >
          <div className="position-picker-thumb">{content}</div>
          <div className="position-picker-label">
            <span className="position-picker-title">
              {note.denomination || (
                <span className="muted">No denomination</span>
              )}
            </span>
            <span className="position-picker-subtitle">
              {[note.catalog_number, note.grade]
                .filter(Boolean)
                .join(" · ") || <span className="muted">—</span>}
            </span>
          </div>
        </button>
      );
    });
  }
  return (
    <div className="position-picker">
      <input
        aria-label={filterLabel}
        className="filter-input"
        onChange={(event) => setFilter(event.target.value)}
        placeholder={filterLabel}
        type="text"
        value={filter}
      />
      <div className="position-picker-list" ref={listRef}>
        {content}
      </div>
    </div>
  );
};

export { PositionPicker };
