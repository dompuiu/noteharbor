import type { ComponentProps, JSX } from "react";
import KeyboardShortcutsHelp from "./keyboard-shortcuts-help";
import type NotesTableViewTypes from "./notes-table-view-types";
import TableFilterBar from "./table-filter-bar";
import TableFindBar from "./table-find-bar";
import TableOverflowMenu from "./table-overflow-menu";
import columnPickerModule from "./column-picker";
import notesTableViewHelpersModule from "./notes-table-view-helpers";

type NotesTableViewProperties = NotesTableViewTypes["notesTableViewProperties"];
type TableViewExtras = NotesTableViewTypes["tableViewExtras"];

const { ColumnPicker } = columnPickerModule,
  { defaultResetTitle } = notesTableViewHelpersModule,
  FindTableIcon = function FindTableIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="15"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.9"
        viewBox="0 0 24 24"
        width="15"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    );
  },
  ResetTableIcon = function ResetTableIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="15"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
        viewBox="0 0 24 24"
        width="15"
      >
        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
        <path d="M3 3v5h5" />
      </svg>
    );
  },
  FindToggleButton = function FindToggleButton(
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element {
    return (
      <button
        aria-label="Find in this view"
        className="button table-find-toggle"
        data-shortcut="Ctrl+F"
        onClick={properties.table.find.open}
        title="Find in this view (Ctrl/Cmd+F)"
        type="button"
      >
        <FindTableIcon />
        <span className="table-find-toggle-label">Find</span>
      </button>
    );
  },
  ResetViewButton = function ResetViewButton(
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element {
    return (
      <button
        aria-label="Reset view"
        className="button table-reset-toggle"
        onClick={properties.onResetView}
        title={properties.resetTitle ?? defaultResetTitle}
        type="button"
      >
        <ResetTableIcon />
        <span className="table-rail-button-label">Reset view</span>
      </button>
    );
  },
  RailColumnPicker = function RailColumnPicker(
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element {
    return (
      <ColumnPicker
        columns={properties.hideableColumns}
        disabledColumnKey={properties.lastVisibleDataColumnKey}
        onToggle={properties.onToggleColumn}
        visibleColumnKeys={properties.visibleColumnKeys}
      />
    );
  },
  RailOverflowMenu = function RailOverflowMenu(
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element {
    return (
      <TableOverflowMenu
        canResetView={properties.canResetView ?? false}
        columns={properties.hideableColumns}
        disabledColumnKey={properties.lastVisibleDataColumnKey}
        onResetView={properties.onResetView}
        onToggleColumn={properties.onToggleColumn}
        resetTitle={properties.resetTitle ?? defaultResetTitle}
        visibleColumnKeys={properties.visibleColumnKeys}
      />
    );
  },
  railActionsFor = function railActionsFor(
    properties: LockNode<NotesTableViewProperties>,
    extras: LockNode<TableViewExtras>,
  ): JSX.Element | undefined {
    if (!extras.railChrome) {
      return undefined;
    }
    return (
      <>
        {properties.railStart}
        <FindToggleButton {...properties} />
        {properties.canResetView === true && (
          <ResetViewButton {...properties} />
        )}
        <RailColumnPicker {...properties} />
        {extras.compactRail && <RailOverflowMenu {...properties} />}
      </>
    );
  },
  buildFilterBarProperties = function buildFilterBarProperties(
    properties: LockNode<NotesTableViewProperties>,
    extras: LockNode<TableViewExtras>,
  ): ComponentProps<typeof TableFilterBar> {
    const { filterBar, rows } = properties,
      { cursor } = properties.table;
    return {
      availableWidth: extras.chipLayout.availableWidth,
      chipUnits: extras.chipUnits,
      conditions: filterBar.conditions,
      defaultField: filterBar.defaultField,
      hasRows: filterBar.hasRows ?? rows.length > 0,
      onConditionsChange: filterBar.onConditionsChange,
      onFirstRow: filterBar.onFirstRow ?? cursor.focusFirstRow,
      ref: properties.filterBarRef,
      searchColumns: filterBar.searchColumns,
      tagNames: filterBar.tagNames,
    };
  },
  railControlsFor = function railControlsFor(
    properties: LockNode<NotesTableViewProperties>,
    extras: LockNode<TableViewExtras>,
  ): JSX.Element | undefined {
    if (!extras.railChrome) {
      return undefined;
    }
    return <TableFilterBar {...buildFilterBarProperties(properties, extras)} />;
  },
  shortcutsFor = function shortcutsFor(
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element | undefined {
    if (properties.showShortcutsHelp === true) {
      return <KeyboardShortcutsHelp onClose={properties.onCloseShortcuts} />;
    }
    return undefined;
  },
  findBarFor = function findBarFor(
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element | undefined {
    if (properties.table.find.isOpen) {
      return <TableFindBar {...properties.table.find.barProps} />;
    }
    return undefined;
  },
  notesTableViewRailModule = {
    findBarFor,
    railActionsFor,
    railControlsFor,
    shortcutsFor,
  };

export default notesTableViewRailModule;
