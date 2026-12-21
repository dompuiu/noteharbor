import {
  type Dispatch,
  type ReactNode,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";

import TableFilterBar, { type TableFilterBarHandle } from "./table-filter-bar";
import CloseIcon from "./close-icon";
import type DomainTypes from "../types/domain";
import ModalBackdrop from "./modal-backdrop";
import ShowcaseNotePickerActions from "./showcase-note-picker-actions";
import ShowcaseNotePickerHeader from "./showcase-note-picker-header";
import ShowcaseNotePickerList from "./showcase-note-picker-list";
import apiModule from "../lib/api";
import collectTagNames from "../lib/tag-names";
import noteFieldsModule from "../lib/note-fields";
import showcasePickerViewModule from "../lib/showcase-picker-view";
import useAsyncResource from "../lib/use-async-resource";
import useShowcasePickerList from "../lib/use-showcase-picker-list";
import useShowcasePickerModal from "../lib/use-showcase-picker-modal";
import useShowcasePickerSelection from "../lib/use-showcase-picker-selection";

// One picker surface for every "pick a library note" task: the Add dialog's
// Notes tab, the standalone finder a catalog entry opens, and the Replace
// Finder a card's menu opens. The Table filter bar sits over a virtualized
// Thumbnail list; committed chips, Add/Replace, ranges and negation behave as
// They do in the Table, and a sort control orders the list by any picker field.
//
// Every row is one aligned grid: the checkbox, the thumbnail, the note's
// Caption, its catalog number, its grading, its collection and its Owned/Seen
// (or Added) state. The columns keep their x positions from row to row, so the
// List reads as a compact table even though it is not one.
//
// The list carries the Table's keyboard niceties at its own size: Down/j and
// Up/k walk the rows, Home/End jump to the ends, PageDown/PageUp page, Space
// (or Enter) toggles the focused note, and Up from the first row hands focus
// Back to the filter. Down from the filter lands on the first selectable row.
// A row outside the virtual window scrolls in before it takes focus.
//
// Hovering a thumbnail shows the full-size image in a preview bubble. Keyboard
// Navigation keeps the list quiet: the row cursor paints, but no preview opens
// Under the pointer-less user. The selection accumulates across filter
// Changes, so a user can pull notes from several collections into one batch.
// "Add selected (N)" adds and keeps the popup open; "Add & close" adds and
// Closes it.
//
// Data loading: there is no global notes endpoint, so `getAllNotes` is the one
// Seam that fans out to the per-collection `GET /api/collections/:id/notes`
// For every collection the collections provider already loaded, and tags each
// Note with its collection name so the cross-collection list stays legible.
//
// Embedded is the Add dialog's Notes tab: the finder sits inline below the
// Dialog's tabs instead of owning a second modal shell. It hides notes already
// Attached (`excludeNoteIds`), chips each row Owned/Seen, and leads with owned
// Matches in the default order so a library record is one click away.
// Selection, filtering, and virtualization are the same as the standalone
// Picker.
//
// Edit mode passes `mode`/`onModeChange`/`notice` to add the Notes ↔ Catalog
// Entries switch and the inline skipped-notes line; `onAdd` then receives the
// Active mode as its third argument. The Add dialog's Notes tab leaves all
// Three out.

interface ShowcaseNotePickerProperties {
  node: DomainTypes.ShowcaseNode | undefined;
  collections?: DomainTypes.Collection[];
  embedded?: boolean;
  excludeNoteIds?: number[];
  mode?: string;
  notice?: string;
  singleSelect?: boolean;
  onAdd: (
    ids: number[],
    notes: DomainTypes.Note[],
    mode: string,
  ) => Promise<void> | void;
  onClose: () => void;
  onModeChange?: (mode: string) => void;
}

interface ShowcasePickerBodyProperties {
  add: (isCloseAfter: boolean) => Promise<void>;
  addError: string;
  addedIds: Set<number>;
  availableNotes: DomainTypes.Note[];
  busy: boolean;
  catalogFinder: boolean;
  catalogRule: string;
  conditions: DomainTypes.FilterCondition[];
  embedded: boolean;
  filterBarRef: RefObject<TableFilterBarHandle | null>;
  list: ReturnType<typeof useShowcasePickerList>;
  listRef: RefObject<HTMLDivElement | null>;
  loadError: string;
  loading: boolean;
  mode: string;
  notice: string;
  notes: DomainTypes.Note[];
  onClose: () => void;
  onModeChange: ((mode: string) => void) | undefined;
  resolvedSortDirection: "asc" | "desc";
  selectAllRef: RefObject<HTMLInputElement | null>;
  selection: ReturnType<typeof useShowcasePickerSelection>;
  setConditions: Dispatch<SetStateAction<DomainTypes.FilterCondition[]>>;
  singleSelect: boolean;
  sortKey: string;
  tagNames: string[];
  toggleSort: (key: string) => void;
  visible: DomainTypes.Note[];
}

interface ShowcasePickerFrameProperties {
  ariaLabel: string;
  children: ReactNode;
  embedded: boolean;
  onClose: () => void;
  panelRef: RefObject<HTMLDivElement | null>;
  subtitle: string;
  title: string;
}

interface ShowcasePickerCloseButtonProperties {
  onClose: () => void;
}

type PickerSelection = ReturnType<typeof useShowcasePickerSelection>;

const { applyPickerView, defaultPickerSortKey, pickerColumns } =
    showcasePickerViewModule,
  { getAllNotes } = apiModule,
  { showcasePickerFields } = noteFieldsModule,
  pickerAddErrorMessage = function pickerAddErrorMessage(
    error: unknown,
  ): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return "Could not add the notes.";
  },
  beginPickerAdd = function beginPickerAdd(
    setBusy: (isBusy: boolean) => void,
    setError: (message: string) => void,
  ): void {
    setBusy(true);
    setError("");
  },
  finishPickerAdd = function finishPickerAdd({
    closeAfter,
    onClose,
    selection,
    setBusy,
  }: {
    closeAfter: boolean;
    onClose: () => void;
    selection: PickerSelection;
    setBusy: (isBusy: boolean) => void;
  }): void {
    selection.setSelectedIds(new Set());
    setBusy(false);
    if (closeAfter) {
      onClose();
    }
  },
  failPickerAdd = function failPickerAdd(
    error: unknown,
    setBusy: (isBusy: boolean) => void,
    setError: (message: string) => void,
  ): void {
    setError(pickerAddErrorMessage(error));
    setBusy(false);
  },
  pickerTitleText = function pickerTitleText(
    isSingleSelect: boolean,
    nodeLabel: string,
  ): string {
    if (isSingleSelect) {
      return `Replace “${nodeLabel}” with a note`;
    }
    return `Add notes to “${nodeLabel}”`;
  },
  pickerSubtitleText = function pickerSubtitleText(
    isSingleSelect: boolean,
  ): string {
    if (isSingleSelect) {
      return "Pick a library note to take this card's place. The card keeps its position.";
    }
    return "Pick library notes to add to this card.";
  },
  pickerCatalogRule = function pickerCatalogRule(
    mode: string,
    conditions: DomainTypes.FilterCondition[],
  ): string {
    if (mode === "catalog") {
      return "A note joins the entry with the same catalog value in this block; a note without one is skipped.";
    }
    if (conditions.some((condition) => condition.field === "catalog_number")) {
      return "The catalog filter keeps the family rule: 22 matches 22, 22a, 22b, and 22s — never 220. A letters-only catalog base is a prefix, so M matches M1 and MA.";
    }
    return "";
  },
  pickerSortDirection = function pickerSortDirection(
    sortDirection: DomainTypes.SortDirection,
  ): "asc" | "desc" {
    if (sortDirection === "desc") {
      return "desc";
    }
    return "asc";
  },
  pickerAriaLabel = function pickerAriaLabel(isSingleSelect: boolean): string {
    if (isSingleSelect) {
      return "Replace note";
    }
    return "Add notes";
  },
  ShowcasePickerBody = function ShowcasePickerBody({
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
    onClose,
    onModeChange,
    resolvedSortDirection,
    selectAllRef,
    selection,
    setConditions,
    singleSelect,
    sortKey,
    tagNames,
    toggleSort,
    visible,
  }: ShowcasePickerBodyProperties) {
    return (
      <>
        <div className="showcase-picker-toolbar">
          <TableFilterBar
            conditions={conditions}
            hasRows={visible.length > 0}
            onConditionsChange={setConditions}
            onEscape={onClose}
            onFirstRow={list.focusFirstRow}
            popoverClassName="showcase-picker-popover"
            ref={filterBarRef}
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
              onClick={() => onModeChange("notes")}
              type="button"
            >
              Notes
            </button>
            <button
              aria-pressed={mode === "catalog"}
              className="showcase-picker-mode"
              onClick={() => onModeChange("catalog")}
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
            sortDirection={resolvedSortDirection}
            sortKey={sortKey}
            onToggleSelectAll={selection.toggleSelectAllVisible}
            onToggleSort={toggleSort}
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
          onAdd={add}
        />
      </>
    );
  },
  ShowcasePickerCloseButton = function ShowcasePickerCloseButton({
    onClose,
  }: ShowcasePickerCloseButtonProperties) {
    return (
      <button
        aria-label="Close note picker"
        className="showcase-add-close showcase-add-close--icon"
        onClick={onClose}
        title="Close"
        type="button"
      >
        <CloseIcon />
      </button>
    );
  },
  ShowcasePickerFrame = function ShowcasePickerFrame({
    ariaLabel,
    children,
    embedded,
    onClose,
    panelRef,
    subtitle,
    title,
  }: ShowcasePickerFrameProperties) {
    if (embedded) {
      return (
        <section
          aria-label="Add notes"
          className="showcase-picker showcase-picker--embedded"
        >
          {children}
        </section>
      );
    }
    return (
      <ModalBackdrop
        ariaLabel={ariaLabel}
        backdropClassName="showcase-manager-backdrop"
        onClose={onClose}
        panelClassName="showcase-manager showcase-add-dialog showcase-picker-dialog"
        panelRef={panelRef}
      >
        <div className="showcase-manager-head">
          <h2 className="showcase-manager-title">{title}</h2>
          <p className="showcase-manager-subtitle">{subtitle}</p>
          <ShowcasePickerCloseButton onClose={onClose} />
        </div>
        <div className="showcase-picker-body">{children}</div>
      </ModalBackdrop>
    );
  },
  useShowcasePickerMount = function useShowcasePickerMount({
    embedded,
    filterBarRef,
    onClose,
    panelRef,
  }: {
    embedded: boolean;
    filterBarRef: RefObject<TableFilterBarHandle | null>;
    onClose: () => void;
    panelRef: RefObject<HTMLDivElement | null>;
  }): void {
    useShowcasePickerModal({
      embedded,
      filterBarRef,
      onClose,
      panelRef,
    });

    // The picker opens with its one filter input focused, whether it owns the
    // Modal (Replace) or sits inside the Add dialog's Notes tab. The Add dialog
    // Has no focus of its own, so this is also what moves focus into the modal.
    useEffect(() => {
      filterBarRef.current?.focus();
    }, [filterBarRef]);
  },
  ShowcaseNotePicker = function ShowcaseNotePicker({
    node,
    collections = [],
    embedded = false,
    excludeNoteIds,
    mode = "notes",
    notice = "",
    singleSelect = false,
    onAdd,
    onClose,
    onModeChange,
  }: ShowcaseNotePickerProperties) {
    const [conditions, setConditions] = useState<DomainTypes.FilterCondition[]>(
        [],
      ),
      [sortKey, setSortKey] = useState(defaultPickerSortKey),
      [sortDirection, setSortDirection] =
        useState<DomainTypes.SortDirection>("asc"),
      [busy, setBusy] = useState(false),
      [addError, setAddError] = useState(""),
      filterBarReference = useRef<TableFilterBarHandle | null>(null),
      listReference = useRef<HTMLDivElement | null>(null),
      panelReference = useRef<HTMLDivElement | null>(null),
      selectAllReference = useRef<HTMLInputElement | null>(null),
      collectionKey = collections.map((collection) => collection.id).join(","),
      loadNotes = async function loadNotes(): Promise<DomainTypes.Note[]> {
        const payload = await getAllNotes(collections, showcasePickerFields);
        return payload.notes;
      },
      {
        data: notes,
        loading,
        error: loadError,
      } = useAsyncResource<DomainTypes.Note[]>(
        () => {
          if (collections.length > 0) {
            return loadNotes();
          }
          return;
        },
        [collectionKey],
        {
          errorFallback: "Could not load notes.",
          initial: [],
        },
      ),
      addedIds = new Set(
        (node?.children ?? [])
          .filter((child) => child.node_type === "note")
          .map((child) => child.note_id)
          .filter((noteId): noteId is number => noteId != undefined),
      );

    useShowcasePickerMount({
      embedded,
      filterBarRef: filterBarReference,
      onClose,
      panelRef: panelReference,
    });

    // The replacement finder hides the note the card already presents instead of
    // Showing it disabled: there is nothing to pick on a note already attached.
    // A missing list keeps the standalone finder unchanged.
    {
      const excludedIds = new Set(excludeNoteIds);
      {
        const availableNotes: DomainTypes.Note[] = notes.filter(
            (note) => !excludedIds.has(note.id),
          ),
          // Tag names offered as suggestions by the filter bar. The picker only
          // Suggests tags that some note already carries, exactly like the Table.
          tagNames = collectTagNames(notes),
          // The catalog finder (the Add dialog and a replacement finder) treats owned
          // Records as the likely pick: their rows chip Owned/Seen and owned matches
          // Lead. The batch add finder keeps its plain collection order.
          catalogFinder =
            embedded || singleSelect || node?.node_type === "catalog_entry";
        // Filter chips use the Table's condition model; the sort control replaces
        // The picker's default collection order once a field is chosen. Owned-first
        // Stays a default-order affordance, not a competing sort.
        {
          const visible: DomainTypes.Note[] = applyPickerView(availableNotes, {
              conditions,
              ownedFirst: catalogFinder,
              sortDirection,
              sortKey,
            }),
            selection = useShowcasePickerSelection({
              addedIds,
              selectAllRef: selectAllReference,
              singleSelect,
              visible,
            }),
            resetKey = `${sortKey}|${sortDirection}|${JSON.stringify(conditions)}`,
            list = useShowcasePickerList({
              addedIds,
              filterBarRef: filterBarReference,
              listRef: listReference,
              resetKey,
              visible,
            }),
            // A header click cycles the column: ascending, descending, then back to the
            // Picker's default collection order. The chevron disappears in the last
            // State, so "no arrow" always means "default order".
            toggleSort = function toggleSort(key: string): void {
              if (sortKey !== key) {
                setSortKey(key);
                setSortDirection("asc");
                return;
              }

              if (sortDirection === "asc") {
                setSortDirection("desc");
                return;
              }

              setSortKey(defaultPickerSortKey);
              setSortDirection("asc");
            },
            add = async function add(isCloseAfter: boolean): Promise<void> {
              const ids = [...selection.selectedIds];

              if (ids.length === 0 || busy) {
                return;
              }

              beginPickerAdd(setBusy, setAddError);
              try {
                await onAdd(ids, notes, mode);
                finishPickerAdd({
                  closeAfter: isCloseAfter,
                  onClose,
                  selection,
                  setBusy,
                });
              } catch (error) {
                failPickerAdd(error, setBusy, setAddError);
              }
            },
            nodeLabel = node?.name ?? "this node",
            pickerTitle = pickerTitleText(singleSelect, nodeLabel),
            pickerSubtitle = pickerSubtitleText(singleSelect),
            catalogRule = pickerCatalogRule(mode, conditions),
            resolvedSortDirection = pickerSortDirection(sortDirection),
            resolvedAriaLabel = pickerAriaLabel(singleSelect),
            pickerBody = (
              <ShowcasePickerBody
                add={add}
                addError={addError}
                addedIds={addedIds}
                availableNotes={availableNotes}
                busy={busy}
                catalogFinder={catalogFinder}
                catalogRule={catalogRule}
                conditions={conditions}
                embedded={embedded}
                filterBarRef={filterBarReference}
                list={list}
                listRef={listReference}
                loadError={loadError}
                loading={loading}
                mode={mode}
                notice={notice}
                notes={notes}
                onClose={onClose}
                onModeChange={onModeChange}
                resolvedSortDirection={resolvedSortDirection}
                selectAllRef={selectAllReference}
                selection={selection}
                setConditions={setConditions}
                singleSelect={singleSelect}
                sortKey={sortKey}
                tagNames={tagNames}
                toggleSort={toggleSort}
                visible={visible}
              />
            );

          return (
            <ShowcasePickerFrame
              ariaLabel={resolvedAriaLabel}
              embedded={embedded}
              onClose={onClose}
              panelRef={panelReference}
              subtitle={pickerSubtitle}
              title={pickerTitle}
            >
              {pickerBody}
            </ShowcasePickerFrame>
          );
        }
      }
    }
  };

export default ShowcaseNotePicker;
