import AllNotesEmptyContent from "./all-notes-empty-content";
import AllNotesLoadState from "./all-notes-load-state";
import AllNotesTable from "./all-notes-table";
import type AllNotesTableTypes from "./all-notes-table.types";
import type { JSX } from "react";
import allNotesColumnsModule from "../lib/all-notes-columns";
import type useAllNotesScreenActions from "./use-all-notes-screen-actions";
import type useAllNotesScreenData from "./use-all-notes-screen-data";

interface AllNotesContentProperties {
  readonly actions: AllNotesActions;
  readonly data: AllNotesData;
}

type AllNotesData = Readonly<ReturnType<typeof useAllNotesScreenData>>;
type AllNotesActions = Readonly<ReturnType<typeof useAllNotesScreenActions>>;
type AllNotesTableProperties = AllNotesTableTypes["AllNotesTableProperties"];
type AllNotesTableDataProperties = Pick<
  AllNotesTableProperties,
  | "allNotes"
  | "canResetView"
  | "collectionCount"
  | "collectionOptions"
  | "columns"
  | "conditions"
  | "emptyContent"
  | "hasActiveFilters"
  | "hideableColumns"
  | "lastVisibleDataColumnKey"
  | "notes"
  | "paintedConditions"
  | "rowsPending"
  | "searchColumns"
>;
type AllNotesTableSortProperties = Pick<
  AllNotesTableProperties,
  | "selectedCollectionId"
  | "showToolbar"
  | "slideshowActive"
  | "sortDirection"
  | "sortKey"
  | "tagNames"
  | "totalCount"
  | "visibleColumnKeys"
>;
type AllNotesTableEventProperties = Pick<
  AllNotesTableProperties,
  | "onAddNote"
  | "onApplyTagFilter"
  | "onClearFilters"
  | "onCollectionChange"
  | "onConditionsChange"
  | "onOpenNote"
  | "onResetView"
  | "onSearchAll"
  | "onSort"
  | "onToggleColumn"
>;

const { hideableAllNotesColumns } = allNotesColumnsModule,
  buildAllNotesTableEmptyContent = function buildAllNotesTableEmptyContent(
    data: AllNotesData,
  ): LockedReactNode {
    return (
      <AllNotesEmptyContent
        collectionName={data.selectedCollection?.name ?? undefined}
        emptyLibrary={data.isEmptyLibrary}
        onClearFilters={data.route.handleClearFilters}
      />
    );
  },
  buildAllNotesTableDataProperties = function buildAllNotesTableDataProperties(
    data: AllNotesData,
  ): AllNotesTableDataProperties {
    return {
      allNotes: data.notes,
      canResetView: data.canResetView,
      collectionCount: data.collectionCount,
      collectionOptions: data.collectionOptions,
      columns: data.visibleColumns,
      conditions: data.conditions,
      emptyContent: buildAllNotesTableEmptyContent(data),
      hasActiveFilters: data.hasActiveFilters,
      hideableColumns: hideableAllNotesColumns,
      lastVisibleDataColumnKey: data.lastVisibleDataColumnKey,
      notes: data.visibleNotes,
      paintedConditions: data.deferredConditions,
      rowsPending: data.isRowsPending,
      searchColumns: data.searchColumns,
    };
  },
  buildAllNotesTableSortProperties = function buildAllNotesTableSortProperties(
    data: AllNotesData,
  ): AllNotesTableSortProperties {
    return {
      selectedCollectionId: data.selectedCollectionId,
      showToolbar: data.collectionCount > 0,
      slideshowActive: data.slideshowActive,
      sortDirection: data.sortDirection,
      sortKey: data.sortKey,
      tagNames: data.tagNames,
      totalCount: data.totalCount,
      visibleColumnKeys: data.visibleColumnKeys,
    };
  },
  buildAllNotesTableEventProperties =
    function buildAllNotesTableEventProperties(
      data: AllNotesData,
      actions: AllNotesActions,
    ): AllNotesTableEventProperties {
      const { route } = data;
      return {
        onAddNote: actions.handleAddNote,
        onApplyTagFilter: route.handleApplyTagFilter,
        onClearFilters: route.handleClearFilters,
        onCollectionChange: route.handleCollectionChange,
        onConditionsChange: route.handleConditionsChange,
        onOpenNote: actions.handleOpenNote,
        onResetView: route.handleResetView,
        onSearchAll: route.handleClearFilters,
        onSort: route.handleSort,
        onToggleColumn: actions.handleToggleColumn,
      };
    },
  AllNotesLoadStateCard = function AllNotesLoadStateCard({
    actions,
    data,
  }: AllNotesContentProperties): JSX.Element {
    return (
      <AllNotesLoadState
        error={data.displayError}
        loading={data.loading}
        onRetry={() => {
          void actions.handleRetry();
        }}
      />
    );
  },
  AllNotesContent = function AllNotesContent({
    actions,
    data,
  }: AllNotesContentProperties): JSX.Element {
    if (data.displayError || data.loading) {
      return <AllNotesLoadStateCard actions={actions} data={data} />;
    }
    const tableProperties = {
      ...buildAllNotesTableDataProperties(data),
      ...buildAllNotesTableEventProperties(data, actions),
      ...buildAllNotesTableSortProperties(data),
    };
    return <AllNotesTable {...tableProperties} />;
  };

export default AllNotesContent;
