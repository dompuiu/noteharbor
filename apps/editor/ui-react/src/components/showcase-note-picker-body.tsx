import type { Dispatch, JSX, SetStateAction } from "react";
import TableFilterBar, { type TableFilterBarHandle } from "./table-filter-bar";
import type DomainTypes from "../types/domain";
import ShowcaseNotePickerActions from "./showcase-note-picker-actions";
import ShowcaseNotePickerHeader from "./showcase-note-picker-header";
import ShowcaseNotePickerList from "./showcase-note-picker-list";
import showcasePickerViewModule from "../lib/showcase-picker-view";

interface PickerSelectionView {
  readonly allVisibleSelected: boolean;
  readonly selectableVisible: readonly DomainTypes.Note[];
  readonly selectedIds: Readonly<Set<number>>;
  readonly toggle: (noteId: number) => void;
  readonly toggleSelectAllVisible: () => void;
}

type PickerListMeasureElement<Item extends Element = Element> = (
  node: Item | null,
) => void;

interface PickerListState {
  readonly focusFirstRow: () => void;
  readonly handleListKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
  ) => void;
  readonly hideThumbPreview: (noteId: number) => void;
  readonly registerRowElement: (
    noteId: number,
    element?: LockedHTMLDivElement | null,
  ) => void;
  readonly registerThumbElement: (
    noteId: number,
    element?: LockedHTMLElement | null,
  ) => void;
  readonly rowVirtualizer: {
    readonly measureElement: PickerListMeasureElement;
  };
  readonly scrollbarWidth: number;
  readonly setActiveRow: (noteId: number | undefined) => void;
  readonly showThumbPreview: (noteId: number) => void;
  readonly thumbPreview:
    | { readonly noteId: number; readonly offsetY: number }
    | undefined;
  readonly totalSize: number;
  readonly useVirtualList: boolean;
  readonly virtualRows: readonly {
    readonly index: number;
    readonly start: number;
  }[];
}

interface ShowcaseNotePickerBodyProperties {
  readonly add: (isCloseAfter: boolean) => Promise<void>;
  readonly addError: string;
  readonly addedIds: Readonly<Set<number>>;
  readonly availableNotes: readonly DomainTypes.Note[];
  readonly busy: boolean;
  readonly catalogFinder: boolean;
  readonly catalogRule: string;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly embedded: boolean;
  readonly filterBarRef: LockedReferenceObject<TableFilterBarHandle | null>;
  readonly list: PickerListState;
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly loadError: string;
  readonly loading: boolean;
  readonly mode: string;
  readonly notice: string;
  readonly notes: readonly DomainTypes.Note[];
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly selection: PickerSelectionView;
  readonly singleSelect: boolean;
  readonly sortDirection: "asc" | "desc";
  readonly sortKey: string;
  readonly tagNames: readonly string[];
  readonly visible: readonly DomainTypes.Note[];
  readonly onClose: () => void;
  readonly onConditionsChange: Dispatch<
    SetStateAction<readonly DomainTypes.FilterCondition[]>
  >;
  readonly onModeChange?: (mode: string) => void;
  readonly onToggleSort: (key: string) => void;
}

const { pickerColumns } = showcasePickerViewModule,
  ShowcaseNotePickerBody = function ShowcaseNotePickerBody({
    add,
    addError,
    addedIds,
    availableNotes,
    busy,
    catalogFinder,
    catalogRule,
    conditions,
    embedded,
    filterBarRef,
    list,
    listRef,
    loadError,
    loading,
    mode,
    notice,
    notes,
    selectAllRef,
    selection,
    singleSelect,
    sortDirection,
    sortKey,
    tagNames,
    visible,
    onClose,
    onConditionsChange,
    onModeChange,
    onToggleSort,
  }: ShowcaseNotePickerBodyProperties): JSX.Element {
    return (
      <>
        <div className="showcase-picker-toolbar">
          <TableFilterBar
            conditions={conditions}
            hasRows={visible.length > 0}
            onConditionsChange={onConditionsChange}
            onEscape={onClose}
            onFirstRow={list.focusFirstRow}
            popoverClassName="showcase-picker-popover"
            ref={(element: TableFilterBarHandle | null): void => {
              Reflect.set(filterBarRef, "current", element);
            }}
            searchColumns={pickerColumns}
            tagNames={tagNames}
          />
        </div>

        {onModeChange && (
          <div
            aria-label="Add notes as"
            className="showcase-picker-modes"
            role="group"
          >
            <button
              aria-pressed={mode === "notes"}
              className="showcase-picker-mode"
              onClick={() => {
                onModeChange("notes");
              }}
              type="button"
            >
              Notes
            </button>
            <button
              aria-pressed={mode === "catalog"}
              className="showcase-picker-mode"
              onClick={() => {
                onModeChange("catalog");
              }}
              type="button"
            >
              Catalog entries
            </button>
          </div>
        )}

        {Boolean(catalogRule) && (
          <p className="showcase-picker-note">{catalogRule}</p>
        )}

        {Boolean(notice) && (
          <p
            aria-live="polite"
            className="showcase-picker-notice"
            role="status"
          >
            {notice}
          </p>
        )}

        <div className="showcase-picker-table">
          <ShowcaseNotePickerHeader
            allVisibleSelected={selection.allVisibleSelected}
            catalogFinder={catalogFinder}
            scrollbarWidth={list.scrollbarWidth}
            selectAllRef={selectAllRef}
            selectableCount={selection.selectableVisible.length}
            singleSelect={singleSelect}
            sortDirection={sortDirection}
            sortKey={sortKey}
            onToggleSelectAll={selection.toggleSelectAllVisible}
            onToggleSort={onToggleSort}
          />

          <ShowcaseNotePickerList
            addedIds={addedIds}
            availableCount={availableNotes.length}
            catalogFinder={catalogFinder}
            list={list}
            listRef={listRef}
            loadError={loadError}
            loading={loading}
            notesCount={notes.length}
            selectedIds={selection.selectedIds}
            visible={visible}
            onHidePreview={list.hideThumbPreview}
            onSetActiveRow={list.setActiveRow}
            onShowPreview={list.showThumbPreview}
            onToggle={selection.toggle}
          />
        </div>

        <ShowcaseNotePickerActions
          addError={addError}
          availableCount={availableNotes.length}
          busy={busy}
          embedded={embedded}
          ready={!loading && !loadError}
          selectedCount={selection.selectedIds.size}
          singleSelect={singleSelect}
          visibleCount={visible.length}
          onAdd={(isCloseAfter: boolean) => {
            void add(isCloseAfter);
          }}
        />
      </>
    );
  };

export default ShowcaseNotePickerBody;
