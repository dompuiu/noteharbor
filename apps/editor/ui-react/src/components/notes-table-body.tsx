/* oxlint-disable sort-imports -- import groups follow existing file convention */
import { type JSX, useMemo } from "react";
import collectTagNames from "../lib/tag-names";
import tableColumnsModule from "../lib/table-columns";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import type UiTypes from "../types/ui";
import CollectionHeading, {
  type CollectionHeadingProperties,
} from "./collection-heading";
import notesTableBodyPartsModule from "./notes-table-body-parts";
import type NotesTableBodyModels from "./notes-table-body-models";
import NotesTableBodyOverlays from "./notes-table-body-overlays";
import type NotesTableBodyTypes from "./notes-table-body-types";
import notesTableBodyViewModule from "./notes-table-body-view";

type TableModel = NotesTableBodyTypes["TableModel"];

interface ContainerModel {
  readonly hasActiveFilters: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly isCollectionEditing: boolean;
  readonly isNewCollection: boolean;
  readonly loadError: string;
  readonly loading: boolean;
  readonly loadingCollections: boolean;
  readonly noCollections: boolean;
  readonly notesCount: number;
  readonly onClearFilters: () => void;
  readonly onCreateNote: () => void;
  readonly onRetryLoad: () => void;
}

interface NotesTableBodyProperties {
  readonly actionError: string;
  readonly bulk: NotesTableBodyModels["bulk"];
  readonly collectionsError: string;
  readonly container: ContainerModel;
  readonly handlers: TableViewTypes.RowHandlers;
  readonly heading: CollectionHeadingProperties;
  readonly inert: boolean;
  readonly localToastRef: LockedReferenceObject<UiTypes.ToastHandle | null>;
  readonly move: NotesTableBodyModels["move"] | undefined;
  readonly panels: NotesTableBodyModels["panels"];
  readonly showLocalToastHost: boolean;
  readonly table: TableModel;
}

// The screen's body under the overlays: the card's errors, the Move dialog,
// The bulk panels, the collection heading and the one table view. The screen
// Owns the state; this file owns the arrangement.
const { defaultSortKey } = tableColumnsModule,
  {
    renderBulkBar,
    renderEmptyContent,
    resolveCardClassName,
    resolveFooterSummary,
    resolveSortLabel,
    resolveSortWord,
    tableCardBodyFor,
  } = notesTableBodyPartsModule,
  { NotesTableBodyTableView } = notesTableBodyViewModule,
  areNotesLoading = function areNotesLoading(
    container: ContainerModel,
  ): boolean {
    return container.loading || container.loadingCollections;
  },
  canResetTableView = function canResetTableView(
    container: ContainerModel,
    table: TableModel,
  ): boolean {
    return (
      container.hasActiveFilters ||
      table.sortKey !== defaultSortKey ||
      table.sortDirection !== "asc" ||
      table.selectedIdSet.size > 0
    );
  },
  isTableViewEmpty = function isTableViewEmpty(table: TableModel): boolean {
    return table.rowsCount === 0 && table.rows.length === 0;
  },
  useTagNames = function useTagNames(
    notes: readonly DomainTypes.Note[],
  ): readonly string[] {
    return useMemo(() => collectTagNames(notes), [notes]);
  },
  buildPage = function buildPage(
    properties: NotesTableBodyProperties,
    tagNames: readonly string[],
  ): NotesTableBodyTypes["NotesTableBodyPage"] {
    const isLoadingNotes = areNotesLoading(properties.container),
      { container, table } = properties;
    return {
      canResetView: canResetTableView(container, table),
      cardBody: tableCardBodyFor(container, isLoadingNotes),
      cardClassName: resolveCardClassName(isLoadingNotes, container.loadError),
      emptyContent: renderEmptyContent(table.rowsCount, container),
      isEmptyView: isTableViewEmpty(table),
      resolvedBulkBar: renderBulkBar(properties.bulk, properties.panels),
      resolvedFooterSummary: resolveFooterSummary(container.notesCount),
      sortLabel: resolveSortLabel(table.sortKey),
      sortWord: resolveSortWord(table.sortDirection),
      tagNames,
    };
  },
  NotesTableBody = function NotesTableBody(
    properties: NotesTableBodyProperties,
  ): JSX.Element {
    const page = buildPage(properties, useTagNames(properties.container.notes));
    return (
      <div className="screen-body" inert={properties.inert}>
        <NotesTableBodyOverlays {...properties} />
        <CollectionHeading {...properties.heading} />
        <NotesTableBodyTableView {...properties} page={page} />
      </div>
    );
  };

export default NotesTableBody;
