import { type JSX, useEffect, useMemo, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import tableCellsModule from "../lib/table-cells";

interface PositionPickerProperties {
  readonly notes: readonly DomainTypes.Note[];
  readonly onSelect: (id: number) => void;
  readonly selectedId: number | undefined;
}

interface PositionPickerItemProperties {
  readonly note: DomainTypes.Note;
  readonly onSelect: (id: number) => void;
  readonly selectedButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly selectedId: number | undefined;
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
    selectedButtonReference: LockedReferenceObject<LockedHTMLButtonElement | null>,
  ): LockedReferenceObject<LockedHTMLButtonElement | null> | undefined {
    if (isSelected) {
      return selectedButtonReference;
    }
    return undefined;
  },
  PositionThumb = function PositionThumb({
    thumb,
  }: {
    readonly thumb: string | undefined;
  }): JSX.Element {
    if (thumb !== undefined && thumb !== "") {
      return <img alt="" src={thumb} />;
    }
    return <span aria-hidden="true">—</span>;
  },
  PositionTitle = function PositionTitle({
    denomination,
  }: {
    readonly denomination: string | undefined;
  }): JSX.Element {
    let content: JSX.Element | string = (
      <span className="muted">No denomination</span>
    );
    if (denomination !== undefined && denomination !== "") {
      content = denomination;
    }
    return <span className="position-picker-title">{content}</span>;
  },
  PositionSubtitle = function PositionSubtitle({
    catalogNumber,
    grade,
  }: {
    readonly catalogNumber: string | undefined;
    readonly grade: string | undefined;
  }): JSX.Element {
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
  }: PositionPickerItemProperties): JSX.Element {
    const isSelected = note.id === selectedId,
      thumb = noteThumbnailPath(note);

    return (
      <button
        className={`position-picker-item${resolveItemClassName(isSelected)}`}
        onClick={() => {
          onSelect(note.id);
        }}
        ref={(element: LockedHTMLButtonElement | null): void => {
          const reference = resolveSelectedReference(
            isSelected,
            selectedButtonRef,
          );
          if (reference !== undefined) {
            Reflect.set(reference, "current", element);
          }
        }}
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
  }: PositionPickerProperties): JSX.Element {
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
        selectedId === undefined ||
        selectedId === 0 ||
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

    let content: JSX.Element | JSX.Element[] = (
      <p className="muted position-picker-empty">No notes match.</p>
    );
    if (filteredNotes.length > 0) {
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
          onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
            setFilter(event.target.value);
          }}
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
