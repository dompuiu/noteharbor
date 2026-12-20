import type { Dispatch, ReactNode, RefObject, SetStateAction } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

import type {
  Collection,
  FilterCondition,
  Note,
  ShowcaseNode,
  SortDirection,
} from "../types/domain";
import ModalBackdrop from "./ModalBackdrop";
import ShowcaseNotePickerActions from "./ShowcaseNotePickerActions";
import ShowcaseNotePickerHeader from "./ShowcaseNotePickerHeader";
import ShowcaseNotePickerList from "./ShowcaseNotePickerList";
import TableFilterBar from "./TableFilterBar";
import type { TableFilterBarHandle } from "./TableFilterBar";
import apiModule from "../lib/api";
import collectTagNames from "../lib/tagNames";
import noteFieldsModule from "../lib/noteFields";
import showcasePickerViewModule from "../lib/showcasePickerView";
import useAsyncResource from "../lib/useAsyncResource";
import useShowcasePickerList from "../lib/useShowcasePickerList";
import useShowcasePickerModal from "../lib/useShowcasePickerModal";
import useShowcasePickerSelection from "../lib/useShowcasePickerSelection";

let { applyPickerView, defaultPickerSortKey, pickerColumns } =
    showcasePickerViewModule,
  { getAllNotes } = apiModule,
  { showcasePickerFields } = noteFieldsModule;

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

interface ShowcaseNotePickerProps {
  node: ShowcaseNode | undefined;
  collections?: Collection[];
  embedded?: boolean;
  excludeNoteIds?: number[];
  mode?: string;
  notice?: string;
  singleSelect?: boolean;
  onAdd: (ids: number[], notes: Note[], mode: string) => Promise<void> | void;
  onClose: () => void;
  onModeChange?: (mode: string) => void;
}

interface ShowcasePickerBodyProps {
  add: (closeAfter: boolean) => Promise<void>;
  addError: string;
  addedIds: Set<number>;
  availableNotes: Note[];
  busy: boolean;
  catalogFinder: boolean;
  catalogRule: string;
  conditions: FilterCondition[];
  embedded: boolean;
  filterBarRef: RefObject<TableFilterBarHandle | null>;
  list: ReturnType<typeof useShowcasePickerList>;
  listRef: RefObject<HTMLDivElement | null>;
  loadError: string;
  loading: boolean;
  mode: string;
  notice: string;
  notes: Note[];
  onClose: () => void;
  onModeChange: ((mode: string) => void) | undefined;
  resolvedSortDirection: "asc" | "desc";
  selectAllRef: RefObject<HTMLInputElement | null>;
  selection: ReturnType<typeof useShowcasePickerSelection>;
  setConditions: Dispatch<SetStateAction<FilterCondition[]>>;
  singleSelect: boolean;
  sortKey: string;
  tagNames: string[];
  toggleSort: (key: string) => void;
  visible: Note[];
}

interface ShowcasePickerFrameProps {
  ariaLabel: string;
  children: ReactNode;
  embedded: boolean;
  onClose: () => void;
  panelRef: RefObject<HTMLDivElement | null>;
  subtitle: string;
  title: string;
}

type PickerSelection = ReturnType<typeof useShowcasePickerSelection>;

const pickerAddErrorMessage = function pickerAddErrorMessage(
    error: unknown,
  ): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return "Could not add the notes.";
  },
  beginPickerAdd = function beginPickerAdd(
    setBusy: (busy: boolean) => void,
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
    setBusy: (busy: boolean) => void;
  }): void {
    selection.setSelectedIds(new Set());
    setBusy(false);
    if (closeAfter) {
      onClose();
    }
  },
  failPickerAdd = function failPickerAdd(
    error: unknown,
    setBusy: (busy: boolean) => void,
    setError: (message: string) => void,
  ): void {
    setError(pickerAddErrorMessage(error));
    setBusy(false);
  },
  pickerTitleText = function pickerTitleText(
    singleSelect: boolean,
    nodeLabel: string,
  ): string {
    if (singleSelect) {
      return `Replace “${nodeLabel}” with a note`;
    }
    return `Add notes to “${nodeLabel}”`;
  },
  pickerSubtitleText = function pickerSubtitleText(
    singleSelect: boolean,
  ): string {
    if (singleSelect) {
      return "Pick a library note to take this card's place. The card keeps its position.";
    }
    return "Pick library notes to add to this card.";
  },
  pickerCatalogRule = function pickerCatalogRule(
    mode: string,
    conditions: FilterCondition[],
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
    sortDirection: SortDirection,
  ): "asc" | "desc" {
    if (sortDirection === "desc") {
      return "desc";
    }
    return "asc";
  },
  pickerAriaLabel = function pickerAriaLabel(singleSelect: boolean): string {
    if (singleSelect) {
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
  }: ShowcasePickerBodyProps) {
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
  ShowcasePickerFrame = function ShowcasePickerFrame({
    ariaLabel,
    children,
    embedded,
    onClose,
    panelRef,
    subtitle,
    title,
  }: ShowcasePickerFrameProps) {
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
          <button
            aria-label="Close note picker"
            className="showcase-add-close showcase-add-close--icon"
            onClick={onClose}
            title="Close"
            type="button"
          >
            <svg
              aria-hidden="true"
              focusable="false"
              height="16"
              viewBox="0 0 24 24"
              width="16"
            >
              <path
                d="M6 6l12 12M18 6L6 18"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="2"
              />
            </svg>
          </button>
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
  }: ShowcaseNotePickerProps) {
    const [conditions, setConditions] = useState<FilterCondition[]>([]),
      [sortKey, setSortKey] = useState(defaultPickerSortKey),
      [sortDirection, setSortDirection] = useState<SortDirection>("asc"),
      [busy, setBusy] = useState(false),
      [addError, setAddError] = useState(""),
      filterBarRef = useRef<TableFilterBarHandle | null>(null),
      listRef = useRef<HTMLDivElement | null>(null),
      panelRef = useRef<HTMLDivElement | null>(null),
      selectAllRef = useRef<HTMLInputElement | null>(null),
      collectionKey = collections.map((collection) => collection.id).join(","),
      {
        data: notes,
        loading,
        error: loadError,
      } = useAsyncResource<Note[]>(
        () => {
          if (collections.length > 0) {
            return getAllNotes(collections, showcasePickerFields).then(
              (payload) => payload.notes,
            );
          }
          return undefined;
        },
        [collectionKey],
        {
          errorFallback: "Could not load notes.",
          initial: [],
        },
      ),
      addedIds = useMemo<Set<number>>(
        () =>
          new Set(
            (node?.children ?? [])
              .filter((child) => child.node_type === "note")
              .map((child) => child.note_id)
              .filter((noteId): noteId is number => noteId != undefined),
          ),
        [node],
      );

    useShowcasePickerMount({
      embedded,
      filterBarRef,
      onClose,
      panelRef,
    });

    // The replacement finder hides the note the card already presents instead of
    // Showing it disabled: there is nothing to pick on a note already attached.
    // A missing list keeps the standalone finder unchanged.
    {
      const excludedIds = useMemo<Set<number>>(
        () => new Set(excludeNoteIds),
        [excludeNoteIds],
      );
      {
        const availableNotes = useMemo<Note[]>(
            () => notes.filter((note) => !excludedIds.has(note.id)),
            [excludedIds, notes],
          ),
          // Tag names offered as suggestions by the filter bar. The picker only
          // Suggests tags that some note already carries, exactly like the Table.
          tagNames = useMemo(() => collectTagNames(notes), [notes]),
          // The catalog finder (the Add dialog and a replacement finder) treats owned
          // Records as the likely pick: their rows chip Owned/Seen and owned matches
          // Lead. The batch add finder keeps its plain collection order.
          catalogFinder =
            embedded || singleSelect || node?.node_type === "catalog_entry";
        // Filter chips use the Table's condition model; the sort control replaces
        // The picker's default collection order once a field is chosen. Owned-first
        // Stays a default-order affordance, not a competing sort.
        {
          const visible = useMemo<Note[]>(
              () =>
                applyPickerView(availableNotes, {
                  conditions,
                  ownedFirst: catalogFinder,
                  sortDirection,
                  sortKey,
                }),
              [
                availableNotes,
                catalogFinder,
                conditions,
                sortDirection,
                sortKey,
              ],
            ),
            selection = useShowcasePickerSelection({
              addedIds,
              selectAllRef,
              singleSelect,
              visible,
            }),
            resetKey = `${sortKey}|${sortDirection}|${JSON.stringify(conditions)}`,
            list = useShowcasePickerList({
              addedIds,
              filterBarRef,
              listRef,
              resetKey,
              visible,
            });
          // A header click cycles the column: ascending, descending, then back to the
          // Picker's default collection order. The chevron disappears in the last
          // State, so "no arrow" always means "default order".
          let toggleSort = function toggleSort(key: string): void {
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
            add = async function add(closeAfter: boolean): Promise<void> {
              const ids = [...selection.selectedIds];

              if (ids.length === 0 || busy) {
                return;
              }

              beginPickerAdd(setBusy, setAddError);
              try {
                await onAdd(ids, notes, mode);
                finishPickerAdd({ closeAfter, onClose, selection, setBusy });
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
                filterBarRef={filterBarRef}
                list={list}
                listRef={listRef}
                loadError={loadError}
                loading={loading}
                mode={mode}
                notice={notice}
                notes={notes}
                onClose={onClose}
                onModeChange={onModeChange}
                resolvedSortDirection={resolvedSortDirection}
                selectAllRef={selectAllRef}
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
              panelRef={panelRef}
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
