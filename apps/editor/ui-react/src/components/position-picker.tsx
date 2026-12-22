import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import tableCellsModule from "../lib/table-cells";

interface PositionPickerProperties {
  notes: DomainTypes.Note[];
  onSelect: (id: number) => void;
  selectedId: number | undefined;
}

interface PositionPickerItemProperties {
  note: DomainTypes.Note;
  onSelect: (id: number) => void;
  selectedButtonRef: RefObject<HTMLButtonElement | null>;
  selectedId: number | undefined;
}

const { noteThumbnailPath } = tableCellsModule,
  resolveItemClassName = function resolveItemClassName(
    isSelected: boolean,
  ): string {
    if (isSelected) {
      return " is-selected";
    }
    return "";
  },
  resolveSelectedReference = function resolveSelectedReference(
    isSelected: boolean,
    selectedButtonReference: RefObject<HTMLButtonElement | null>,
  ): RefObject<HTMLButtonElement | null> | undefined {
    if (isSelected) {
      return selectedButtonReference;
    }
    return undefined;
  },
  PositionThumb = function PositionThumb({
    thumb,
  }: {
    thumb: string | undefined;
  }) {
    if (thumb) {
      return <img alt="" src={thumb} />;
    }
    return <span aria-hidden="true">—</span>;
  },
  PositionTitle = function PositionTitle({
    denomination,
  }: {
    denomination: string | undefined;
  }) {
    return (
      <span className="position-picker-title">
        {denomination || <span className="muted">No denomination</span>}
      </span>
    );
  },
  PositionSubtitle = function PositionSubtitle({
    catalogNumber,
    grade,
  }: {
    catalogNumber: string | undefined;
    grade: string | undefined;
  }) {
    return (
      <span className="position-picker-subtitle">
        {[catalogNumber, grade].filter(Boolean).join(" · ") || (
          <span className="muted">—</span>
        )}
      </span>
    );
  },
  PositionPickerItem = function PositionPickerItem({
    note,
    onSelect,
    selectedButtonRef,
    selectedId,
  }: PositionPickerItemProperties) {
    const isSelected = note.id === selectedId,
      thumb = noteThumbnailPath(note);

    return (
      <button
        className={`position-picker-item${resolveItemClassName(isSelected)}`}
        onClick={() => onSelect(note.id)}
        ref={resolveSelectedReference(isSelected, selectedButtonRef)}
        type="button"
      >
        <div className="position-picker-thumb">
          <PositionThumb thumb={thumb} />
        </div>
        <div className="position-picker-label">
          <PositionTitle denomination={note.denomination} />
          <PositionSubtitle
            catalogNumber={note.catalog_number}
            grade={note.grade}
          />
        </div>
      </button>
    );
  },
  PositionPicker = function PositionPicker({
    notes,
    onSelect,
    selectedId,
  }: PositionPickerProperties) {
    const filterLabel = "Filter by denomination or catalog number",
      [filter, setFilter] = useState(""),
      listReference = useRef<HTMLDivElement>(null),
      selectedButtonReference = useRef<HTMLButtonElement | null>(null),
      hasAutoScrolledReference = useRef(false),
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
      const listElement = listReference.current,
        selectedElement = selectedButtonReference.current;

      if (
        hasAutoScrolledReference.current ||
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

      hasAutoScrolledReference.current = true;
    }, [selectedId]);

    let content;
    if (filteredNotes.length === 0) {
      content = <p className="muted position-picker-empty">No notes match.</p>;
    } else {
      content = filteredNotes.map((note) => {
        const returnValue = (
          <PositionPickerItem
            key={note.id}
            note={note}
            onSelect={onSelect}
            selectedButtonRef={selectedButtonReference}
            selectedId={selectedId}
          />
        );
        return returnValue;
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
        <div className="position-picker-list" ref={listReference}>
          {content}
        </div>
      </div>
    );
  };

export default PositionPicker;
