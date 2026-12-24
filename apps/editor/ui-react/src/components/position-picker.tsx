import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import positionPickerHooksModule from "./position-picker-hooks";
import tableCellsModule from "../lib/table-cells";

interface ReferenceLike<T> {
  readonly current: T | null;
}

interface PositionPickerProperties {
  readonly notes: readonly DomainTypes.Note[];
  readonly onSelect: (id: number) => void;
  readonly selectedId: number | undefined;
}

interface PositionPickerItemProperties {
  readonly note: DomainTypes.Note;
  readonly onSelect: (id: number) => void;
  readonly selectedButtonRef: ReferenceLike<LockedHTMLButtonElement>;
  readonly selectedId: number | undefined;
}

interface PositionPickerListProperties {
  readonly notes: readonly DomainTypes.Note[];
  readonly onSelect: (id: number) => void;
  readonly selectedButtonRef: ReferenceLike<LockedHTMLButtonElement>;
  readonly selectedId: number | undefined;
}

interface PositionFilterInputProperties {
  readonly state: {
    readonly filter: string;
    readonly setFilter: (value: string) => void;
  };
}

const { noteThumbnailPath } = tableCellsModule,
  { usePositionPickerState } = positionPickerHooksModule,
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
    selectedButtonReference: ReferenceLike<LockedHTMLButtonElement>,
  ): ReferenceLike<LockedHTMLButtonElement> | undefined {
    if (isSelected) {
      return selectedButtonReference;
    }
    return undefined;
  },
  createItemClickHandler = function createItemClickHandler(
    note: DomainTypes.Note,
    onSelect: (id: number) => void,
  ): () => void {
    return function handleItemClick(): void {
      onSelect(note.id);
    };
  },
  createSelectedItemReference = function createSelectedItemReference(
    isSelected: boolean,
    selectedButtonReference: ReferenceLike<LockedHTMLButtonElement>,
  ): (element: LockedHTMLButtonElement | null) => void {
    return function selectedItemReference(element): void {
      const reference = resolveSelectedReference(
        isSelected,
        selectedButtonReference,
      );
      if (reference !== undefined) {
        Reflect.set(reference, "current", element);
      }
    };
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
  PositionItemContent = function PositionItemContent({
    note,
  }: {
    readonly note: DomainTypes.Note;
  }): JSX.Element {
    return (
      <>
        <div className="position-picker-thumb">
          <PositionThumb thumb={noteThumbnailPath(note)} />
        </div>
        <div className="position-picker-label">
          <PositionTitle denomination={note.denomination} />
          <PositionSubtitle
            catalogNumber={note.catalog_number}
            grade={note.grade}
          />
        </div>
      </>
    );
  },
  PositionPickerItem = function PositionPickerItem(
    properties: PositionPickerItemProperties,
  ): JSX.Element {
    const isSelected = properties.note.id === properties.selectedId;
    return (
      <button
        className={`position-picker-item${resolveItemClassName(isSelected)}`}
        onClick={createItemClickHandler(properties.note, properties.onSelect)}
        ref={createSelectedItemReference(
          isSelected,
          properties.selectedButtonRef,
        )}
        type="button"
      >
        <PositionItemContent note={properties.note} />
      </button>
    );
  },
  renderPositionPickerItem = function renderPositionPickerItem(
    note: DomainTypes.Note,
    properties: PositionPickerListProperties,
  ): JSX.Element {
    return (
      <PositionPickerItem
        key={note.id}
        note={note}
        onSelect={properties.onSelect}
        selectedButtonRef={properties.selectedButtonRef}
        selectedId={properties.selectedId}
      />
    );
  },
  PositionPickerList = function PositionPickerList(
    properties: PositionPickerListProperties,
  ): JSX.Element {
    if (properties.notes.length === 0) {
      return <p className="muted position-picker-empty">No notes match.</p>;
    }
    return (
      <>
        {properties.notes.map((note) =>
          renderPositionPickerItem(note, properties),
        )}
      </>
    );
  },
  PositionFilterInput = function PositionFilterInput(
    properties: PositionFilterInputProperties,
  ): JSX.Element {
    const filterLabel = "Filter by denomination or catalog number";
    return (
      <input
        aria-label={filterLabel}
        className="filter-input"
        onChange={(
          event: LockedReactChangeEvent<LockedHTMLInputElement>,
        ): void => {
          properties.state.setFilter(event.target.value);
        }}
        placeholder={filterLabel}
        type="text"
        value={properties.state.filter}
      />
    );
  },
  buildPickerListProperties = function buildPickerListProperties(
    properties: PositionPickerProperties,
    state: Readonly<{
      readonly filteredNotes: readonly DomainTypes.Note[];
      readonly selectedButtonReference: ReferenceLike<LockedHTMLButtonElement>;
    }>,
  ): PositionPickerListProperties {
    return {
      notes: state.filteredNotes,
      onSelect: properties.onSelect,
      selectedButtonRef: state.selectedButtonReference,
      selectedId: properties.selectedId,
    };
  },
  PositionPicker = function PositionPicker(
    properties: PositionPickerProperties,
  ): JSX.Element {
    const state = usePositionPickerState(
      properties.notes,
      properties.selectedId,
    );
    return (
      <div className="position-picker">
        <PositionFilterInput state={state} />
        <div className="position-picker-list" ref={state.listReference}>
          <PositionPickerList
            {...buildPickerListProperties(properties, state)}
          />
        </div>
      </div>
    );
  };

export default PositionPicker;
