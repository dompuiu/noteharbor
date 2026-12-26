"use no memo";

import type { ComponentProps, JSX } from "react";
import TableFilterBar, { type TableFilterBarHandle } from "./table-filter-bar";
import ShowcaseNotePickerActions from "./showcase-note-picker-actions";
import type ShowcaseNotePickerBodyTypes from "./showcase-note-picker-body-types";
import ShowcaseNotePickerHeader from "./showcase-note-picker-header";
import ShowcaseNotePickerList from "./showcase-note-picker-list";
import showcasePickerViewModule from "../lib/showcase-picker-view";

type ShowcaseNotePickerBodyProperties =
  ShowcaseNotePickerBodyTypes["ShowcaseNotePickerBodyProperties"];
type HeaderProperties = ComponentProps<typeof ShowcaseNotePickerHeader>;
type ListProperties = ComponentProps<typeof ShowcaseNotePickerList>;
type ActionsProperties = ComponentProps<typeof ShowcaseNotePickerActions>;
type ListSelectionKeys =
  | "addedIds"
  | "availableCount"
  | "catalogFinder"
  | "list"
  | "listRef"
  | "loadError"
  | "loading"
  | "notesCount"
  | "selectedIds"
  | "visible";
type ListCallbackKeys =
  | "onHidePreview"
  | "onSetActiveRow"
  | "onShowPreview"
  | "onToggle";

interface PickerBodyProperties {
  readonly properties: ShowcaseNotePickerBodyProperties;
}

interface PickerModeButtonProperties {
  readonly isPressed: boolean;
  readonly label: string;
  readonly onClick: () => void;
}

interface PickerModeToggleProperties {
  readonly mode: string;
  readonly onModeChange: (mode: string) => void;
}

interface PickerCatalogRuleProperties {
  readonly catalogRule: string;
}

interface PickerNoticeProperties {
  readonly notice: string;
}

const { pickerColumns } = showcasePickerViewModule,
  createFilterBarReferenceSetter = function createFilterBarReferenceSetter(
    reference: LockedReferenceObject<TableFilterBarHandle | null>,
  ): (element: TableFilterBarHandle | null) => void {
    return (element): void => {
      Reflect.set(reference, "current", element);
    };
  },
  modeSelectHandler = function modeSelectHandler(
    onModeChange: (mode: string) => void,
    modeName: string,
  ): () => void {
    return (): void => {
      onModeChange(modeName);
    };
  },
  modeButtonProperties = function modeButtonProperties(
    label: string,
    modeName: string,
    properties: PickerModeToggleProperties,
  ): PickerModeButtonProperties {
    return {
      isPressed: properties.mode === modeName,
      label,
      onClick: modeSelectHandler(properties.onModeChange, modeName),
    };
  },
  PickerModeButton = function PickerModeButton({
    isPressed,
    label,
    onClick,
  }: PickerModeButtonProperties): JSX.Element {
    return (
      <button
        aria-pressed={isPressed}
        className="showcase-picker-mode"
        onClick={onClick}
        type="button"
      >
        {label}
      </button>
    );
  },
  PickerModeToggle = function PickerModeToggle(
    properties: PickerModeToggleProperties,
  ): JSX.Element {
    return (
      <div
        aria-label="Add notes as"
        className="showcase-picker-modes"
        role="group"
      >
        <PickerModeButton
          {...modeButtonProperties("Notes", "notes", properties)}
        />
        <PickerModeButton
          {...modeButtonProperties("Catalog entries", "catalog", properties)}
        />
      </div>
    );
  },
  PickerCatalogRule = function PickerCatalogRule({
    catalogRule,
  }: PickerCatalogRuleProperties): JSX.Element | undefined {
    if (catalogRule === "") {
      return undefined;
    }
    return <p className="showcase-picker-note">{catalogRule}</p>;
  },
  PickerNotice = function PickerNotice({
    notice,
  }: PickerNoticeProperties): JSX.Element | undefined {
    if (notice === "") {
      return undefined;
    }
    return (
      <p aria-live="polite" className="showcase-picker-notice" role="status">
        {notice}
      </p>
    );
  },
  pickerHeaderProperties = function pickerHeaderProperties(
    properties: ShowcaseNotePickerBodyProperties,
  ): HeaderProperties {
    return {
      allVisibleSelected: properties.selection.allVisibleSelected,
      catalogFinder: properties.catalogFinder,
      onToggleSelectAll: properties.selection.toggleSelectAllVisible,
      onToggleSort: properties.onToggleSort,
      scrollbarWidth: properties.list.scrollbarWidth,
      selectAllRef: properties.selectAllRef,
      selectableCount: properties.selection.selectableVisible.length,
      singleSelect: properties.singleSelect,
      sortDirection: properties.sortDirection,
      sortKey: properties.sortKey,
    };
  },
  pickerListSelectionProperties = function pickerListSelectionProperties(
    properties: ShowcaseNotePickerBodyProperties,
  ): Pick<ListProperties, ListSelectionKeys> {
    return {
      addedIds: properties.addedIds,
      availableCount: properties.availableNotes.length,
      catalogFinder: properties.catalogFinder,
      list: properties.list,
      listRef: properties.listRef,
      loadError: properties.loadError,
      loading: properties.loading,
      notesCount: properties.notes.length,
      selectedIds: properties.selection.selectedIds,
      visible: properties.visible,
    };
  },
  pickerListCallbackProperties = function pickerListCallbackProperties(
    properties: ShowcaseNotePickerBodyProperties,
  ): Pick<ListProperties, ListCallbackKeys> {
    return {
      onHidePreview: properties.list.hideThumbPreview,
      onSetActiveRow: properties.list.setActiveRow,
      onShowPreview: properties.list.showThumbPreview,
      onToggle: properties.selection.toggle,
    };
  },
  pickerActionsProperties = function pickerActionsProperties(
    properties: ShowcaseNotePickerBodyProperties,
  ): ActionsProperties {
    return {
      addError: properties.addError,
      availableCount: properties.availableNotes.length,
      busy: properties.busy,
      embedded: properties.embedded,
      onAdd: (isCloseAfter: boolean): void => {
        void properties.add(isCloseAfter);
      },
      ready: !properties.loading && !properties.loadError,
      selectedCount: properties.selection.selectedIds.size,
      singleSelect: properties.singleSelect,
      visibleCount: properties.visible.length,
    };
  },
  PickerFilterToolbar = function PickerFilterToolbar({
    properties,
  }: PickerBodyProperties): JSX.Element {
    return (
      <div className="showcase-picker-toolbar">
        <TableFilterBar
          conditions={properties.conditions}
          hasRows={properties.visible.length > 0}
          onConditionsChange={properties.onConditionsChange}
          onEscape={properties.onClose}
          onFirstRow={properties.list.focusFirstRow}
          popoverClassName="showcase-picker-popover"
          ref={createFilterBarReferenceSetter(properties.filterBarRef)}
          searchColumns={pickerColumns}
          tagNames={properties.tagNames}
        />
      </div>
    );
  },
  PickerTable = function PickerTable({
    properties,
  }: PickerBodyProperties): JSX.Element {
    return (
      <div className="showcase-picker-table">
        <ShowcaseNotePickerHeader {...pickerHeaderProperties(properties)} />
        <ShowcaseNotePickerList
          {...pickerListSelectionProperties(properties)}
          {...pickerListCallbackProperties(properties)}
        />
      </div>
    );
  },
  PickerActions = function PickerActions({
    properties,
  }: PickerBodyProperties): JSX.Element {
    return (
      <ShowcaseNotePickerActions {...pickerActionsProperties(properties)} />
    );
  },
  showcaseNotePickerBodyPartsModule = {
    PickerActions,
    PickerCatalogRule,
    PickerFilterToolbar,
    PickerModeToggle,
    PickerNotice,
    PickerTable,
  };

export default showcaseNotePickerBodyPartsModule;
