import type AllNotesScreenTypes from "../lib/all-notes-screen-types";
import type DomainTypes from "../types/domain";
import allNotesColumnsModule from "../lib/all-notes-columns";
import type allNotesScreenModelModule from "./all-notes-screen-model";
import { merge } from "solid-js";

type RowsProperties = AllNotesScreenTypes["AllNotesRowsProperties"];
type ScreenModel = ReturnType<
  typeof allNotesScreenModelModule.useAllNotesScreenModel
>;
type BaseKeys =
  | "hideableColumns"
  | "onAddNote"
  | "onCopyNote"
  | "onDeleteNote"
  | "onEditNote"
  | "onMoveNote"
  | "onOpenNote"
  | "onToggleColumn";
type FilterCallbackKeys =
  | "onApplyTagFilter"
  | "onClearFilters"
  | "onCollectionChange"
  | "onConditionsChange";
type ResetCallbackKeys = "onResetView" | "onSearchAll" | "onSort";
type CollectionGetterKeys =
  | "canResetView"
  | "collectionCount"
  | "collectionName";
type MoreCollectionGetterKeys = "collectionOptions" | "allNotes" | "columns";
type NotesGetterKeys = "conditions" | "editorOverlayOpen" | "hasActiveFilters";
type FilterGetterKeys = "lastVisibleDataColumnKey" | "notes" | "searchColumns";
type StatusGetterKeys =
  | "selectedCollectionId"
  | "showToolbar"
  | "slideshowActive";
type SortGetterKeys = "sortDirection" | "sortKey" | "tagNames";
type MetaGetterKeys = "totalCount" | "visibleColumnKeys";

const { hideableAllNotesColumns } = allNotesColumnsModule,
  createBaseRowsProperties = function createBaseRowsProperties(
    model: ScreenModel,
  ): Pick<RowsProperties, BaseKeys> {
    return {
      hideableColumns: hideableAllNotesColumns,
      onAddNote: model.editors.createOverlay.handleAddNote,
      onCopyNote: model.move.actions.handleCopyNote,
      onDeleteNote: model.move.actions.handleDeleteNote,
      onEditNote: model.editors.editHandlers.handleEditNote,
      onMoveNote: model.move.actions.handleMoveNote,
      onOpenNote: model.move.actions.handleOpenNote,
      onToggleColumn: model.columnActions.handleToggleColumn,
    };
  },
  createFilterCallbacks = function createFilterCallbacks(
    model: ScreenModel,
  ): Pick<RowsProperties, FilterCallbackKeys> {
    const { route } = model.query.base.persisted;
    return {
      onApplyTagFilter: (tagName, options): void => {
        route.handleApplyTagFilter(tagName, options);
      },
      onClearFilters: (): void => {
        route.handleClearFilters();
      },
      onCollectionChange: (value): void => {
        route.handleCollectionChange(value);
      },
      onConditionsChange: (updater): void => {
        route.handleConditionsChange(updater);
      },
    };
  },
  createResetCallbacks = function createResetCallbacks(
    model: ScreenModel,
  ): Pick<RowsProperties, ResetCallbackKeys> {
    const { route } = model.query.base.persisted;
    return {
      onResetView: (): void => {
        route.handleResetView();
      },
      onSearchAll: (): void => {
        route.handleClearFilters();
      },
      onSort: (key): void => {
        route.handleSort(key);
      },
    };
  },
  createCollectionGetters = function createCollectionGetters(
    model: ScreenModel,
  ): Pick<RowsProperties, CollectionGetterKeys> {
    const { counts, hasActiveFilters } = model.query.details,
      { route } = model.query.base.persisted,
      { selectedCollection } = model.query.base.selection;
    return {
      get canResetView(): boolean {
        return hasActiveFilters() || route.sortKey() !== undefined;
      },
      get collectionCount(): number {
        return counts().collectionCount;
      },
      get collectionName(): string | undefined {
        return selectedCollection()?.name;
      },
    };
  },
  createMoreCollectionGetters = function createMoreCollectionGetters(
    model: ScreenModel,
  ): Pick<RowsProperties, MoreCollectionGetterKeys> {
    const { counts } = model.query.details,
      { columns, notesData } = model.query.base;
    return {
      get allNotes(): readonly DomainTypes.Note[] {
        return notesData.notes();
      },
      get collectionOptions(): RowsProperties["collectionOptions"] {
        return counts().collectionOptions;
      },
      get columns(): RowsProperties["columns"] {
        return columns.visibleColumns();
      },
    };
  },
  createNotesGetters = function createNotesGetters(
    model: ScreenModel,
  ): Pick<RowsProperties, NotesGetterKeys> {
    const { details } = model.query,
      { createOverlay, editState } = model.editors;
    return {
      get conditions(): RowsProperties["conditions"] {
        return details.conditions();
      },
      get editorOverlayOpen(): boolean {
        return Boolean(editState.editingNote()) || createOverlay.creatingNote();
      },
      get hasActiveFilters(): boolean {
        return details.hasActiveFilters();
      },
    };
  },
  createFilterGetters = function createFilterGetters(
    model: ScreenModel,
  ): Pick<RowsProperties, FilterGetterKeys> {
    const { details } = model.query,
      { columns } = model.query.base;
    return {
      get lastVisibleDataColumnKey(): string | undefined {
        return columns.lastVisibleDataColumnKey();
      },
      get notes(): readonly DomainTypes.Note[] {
        return details.visibleNotes();
      },
      get searchColumns(): RowsProperties["searchColumns"] {
        return columns.searchColumns();
      },
    };
  },
  createStatusGetters = function createStatusGetters(
    model: ScreenModel,
  ): Pick<RowsProperties, StatusGetterKeys> {
    const { counts } = model.query.details,
      { route } = model.query.base.persisted,
      { selectedCollectionId } = model.query.base.selection;
    return {
      get selectedCollectionId(): number | undefined {
        return selectedCollectionId();
      },
      get showToolbar(): boolean {
        return counts().collectionCount > 0;
      },
      get slideshowActive(): boolean {
        return route.slideshowActive();
      },
    };
  },
  createSortGetters = function createSortGetters(
    model: ScreenModel,
  ): Pick<RowsProperties, SortGetterKeys> {
    const { route } = model.query.base.persisted,
      { tagNames } = model.query.status;
    return {
      get sortDirection(): RowsProperties["sortDirection"] {
        return route.sortDirection();
      },
      get sortKey(): string | undefined {
        return route.sortKey();
      },
      get tagNames(): readonly string[] {
        return tagNames();
      },
    };
  },
  createMetaGetters = function createMetaGetters(
    model: ScreenModel,
  ): Pick<RowsProperties, MetaGetterKeys> {
    const { counts } = model.query.details,
      { columns } = model.query.base;
    return {
      get totalCount(): number {
        return counts().totalCount;
      },
      get visibleColumnKeys(): readonly string[] {
        return columns.visibleColumnKeys();
      },
    };
  },
  createRowsProperties = function createRowsProperties(
    model: ScreenModel,
  ): RowsProperties {
    return merge(
      createBaseRowsProperties(model),
      createCollectionGetters(model),
      createMoreCollectionGetters(model),
      createFilterCallbacks(model),
      createResetCallbacks(model),
      createNotesGetters(model),
      createFilterGetters(model),
      createStatusGetters(model),
      createSortGetters(model),
      createMetaGetters(model),
    );
  },
  allNotesTableInputModule = {
    createRowsProperties,
  };

export default allNotesTableInputModule;
