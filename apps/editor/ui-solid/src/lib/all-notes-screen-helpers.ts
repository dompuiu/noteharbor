import type AllNotesScreenTypes from "./all-notes-screen-types";
import type DomainTypes from "../types/domain";
import editableElementModule from "./editable-element";

type UpdateMovedCollectionCountsOptions =
  AllNotesScreenTypes["UpdateMovedCollectionCountsOptions"];

const { isEditableElement } = editableElementModule,
  noop = function noop(): void {
    // Row actions that belong to the editor or Table screen stay inert here.
  },
  filterEmptyMessage = function filterEmptyMessage(
    collectionName: string | undefined,
  ): string {
    if (collectionName !== undefined && collectionName.length > 0) {
      return `No notes in ${collectionName} match every filter in this view.`;
    }
    return "No note matches every filter in this view.";
  },
  isOverlayEscapeTarget = function isOverlayEscapeTarget(
    target: LockedEventTarget | null,
  ): boolean {
    if (!(target instanceof Element)) {
      return false;
    }
    return (
      target.closest(
        "[role='dialog'], [role='menu'], [role='listbox'], .select-dropdown, .scrape-conflict-overlay",
      ) !== null
    );
  },
  doesBlurEditableEscapeTarget = function doesBlurEditableEscapeTarget(
    target: LockedEventTarget | null,
  ): boolean {
    if (!(target instanceof HTMLElement) || !isEditableElement(target)) {
      return false;
    }
    target.blur();
    return true;
  },
  adjustCollectionCount = function adjustCollectionCount(
    scope: UpdateMovedCollectionCountsOptions["scope"],
    collectionId: number,
    delta: number,
  ): void {
    const collection = scope.collections.find(
      (entry) => entry.id === collectionId,
    );
    if (collection) {
      scope.setCollectionNoteCount(
        collection.id,
        Math.max(0, collection.note_count + delta),
      );
    }
  },
  updateMovedCollectionCounts = function updateMovedCollectionCounts(
    options: Readonly<UpdateMovedCollectionCountsOptions>,
  ): void {
    adjustCollectionCount(
      options.scope,
      options.moving.collectionId,
      -options.movedCount,
    );
    adjustCollectionCount(
      options.scope,
      options.destinationCollectionId,
      options.movedCount,
    );
  },
  withSort = function withSort(
    state: DomainTypes.VisibleTableState,
    sort: Readonly<{
      readonly sortDirection: DomainTypes.SortDirection;
      readonly sortKey: string | undefined;
    }>,
  ): DomainTypes.VisibleTableState {
    return {
      ...state,
      sortDirection: sort.sortDirection,
      sortKey: sort.sortKey,
    };
  },
  withColumns = function withColumns(
    state: DomainTypes.VisibleTableState,
    visibleColumnKeys: readonly string[],
  ): DomainTypes.VisibleTableState {
    return { ...state, visibleColumnKeys };
  },
  discardChangesOptions = {
    body: "Your changes will be lost.",
    cancelLabel: "Keep editing",
    confirmLabel: "Discard",
    title: "Discard changes?",
  } as const,
  emptySelectedIds: ReadonlySet<number> = new Set<number>(),
  allNotesScreenHelpers = {
    discardChangesOptions,
    doesBlurEditableEscapeTarget,
    emptySelectedIds,
    filterEmptyMessage,
    isOverlayEscapeTarget,
    noop,
    updateMovedCollectionCounts,
    withColumns,
    withSort,
  };

export default allNotesScreenHelpers;
