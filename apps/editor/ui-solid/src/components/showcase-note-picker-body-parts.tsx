/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- Picker body parts compose the filter toolbar, mode switch, notices, table header/list and footer actions. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import TableFilterBar from "./table-filter-bar";
import ShowcaseNotePickerActions from "./showcase-note-picker-actions";
import type ShowcaseNotePickerBodyTypes from "./showcase-note-picker-body-types";
import ShowcaseNotePickerHeader from "./showcase-note-picker-header";
import ShowcaseNotePickerList from "./showcase-note-picker-list";
import ariaBoolean from "../lib/aria";
import showcasePickerViewModule from "../lib/showcase-picker-view";

type ShowcaseNotePickerBodyProperties =
  ShowcaseNotePickerBodyTypes["ShowcaseNotePickerBodyProperties"];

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
  PickerModeButton = function PickerModeButton(
    properties: PickerModeButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-pressed={ariaBoolean(properties.isPressed)}
        class="showcase-picker-mode"
        onClick={(): void => {
          properties.onClick();
        }}
        type="button"
      >
        {properties.label}
      </button>
    );
  },
  PickerModeToggle = function PickerModeToggle(
    properties: PickerModeToggleProperties,
  ): JSX.Element {
    return (
      <div aria-label="Add notes as" class="showcase-picker-modes" role="group">
        <PickerModeButton
          isPressed={properties.mode === "notes"}
          label="Notes"
          onClick={(): void => {
            properties.onModeChange("notes");
          }}
        />
        <PickerModeButton
          isPressed={properties.mode === "catalog"}
          label="Catalog entries"
          onClick={(): void => {
            properties.onModeChange("catalog");
          }}
        />
      </div>
    );
  },
  PickerCatalogRule = function PickerCatalogRule(
    properties: PickerCatalogRuleProperties,
  ): JSX.Element {
    return (
      <Show when={properties.catalogRule !== ""}>
        <p class="showcase-picker-note">{properties.catalogRule}</p>
      </Show>
    );
  },
  PickerNotice = function PickerNotice(
    properties: PickerNoticeProperties,
  ): JSX.Element {
    return (
      <Show when={properties.notice !== ""}>
        <p aria-live="polite" class="showcase-picker-notice" role="status">
          {properties.notice}
        </p>
      </Show>
    );
  },
  PickerFilterToolbar = function PickerFilterToolbar(
    properties: PickerBodyProperties,
  ): JSX.Element {
    return (
      <div class="showcase-picker-toolbar">
        <TableFilterBar
          conditions={properties.properties.conditions}
          handleReference={properties.properties.filterBarRef}
          hasRows={properties.properties.visible.length > 0}
          onConditionsChange={(updater): void => {
            properties.properties.onConditionsChange(updater);
          }}
          onEscape={properties.properties.onClose}
          onFirstRow={properties.properties.list.focusFirstRow}
          popoverClassName="showcase-picker-popover"
          searchColumns={pickerColumns}
          tagNames={properties.properties.tagNames}
        />
      </div>
    );
  },
  PickerTable = function PickerTable(
    properties: PickerBodyProperties,
  ): JSX.Element {
    return (
      <div class="showcase-picker-table">
        <ShowcaseNotePickerHeader
          allVisibleSelected={
            properties.properties.selection.allVisibleSelected
          }
          catalogFinder={properties.properties.catalogFinder}
          onToggleSelectAll={
            properties.properties.selection.toggleSelectAllVisible
          }
          onToggleSort={properties.properties.onToggleSort}
          scrollbarWidth={properties.properties.list.scrollbarWidth}
          selectAllRef={properties.properties.selectAllRef}
          selectableCount={
            properties.properties.selection.selectableVisible.length
          }
          singleSelect={properties.properties.singleSelect}
          sortDirection={properties.properties.sortDirection}
          sortKey={properties.properties.sortKey}
        />
        <ShowcaseNotePickerList
          addedIds={properties.properties.addedIds}
          availableCount={properties.properties.availableNotes.length}
          catalogFinder={properties.properties.catalogFinder}
          list={properties.properties.list}
          listRef={properties.properties.listRef}
          loadError={properties.properties.loadError}
          loading={properties.properties.loading}
          notesCount={properties.properties.notes.length}
          onHidePreview={properties.properties.list.hideThumbPreview}
          onSetActiveRow={properties.properties.list.setActiveRow}
          onShowPreview={properties.properties.list.showThumbPreview}
          onToggle={properties.properties.selection.toggle}
          selectedIds={properties.properties.selection.selectedIds}
          visible={properties.properties.visible}
        />
      </div>
    );
  },
  PickerActions = function PickerActions(
    properties: PickerBodyProperties,
  ): JSX.Element {
    return (
      <ShowcaseNotePickerActions
        addError={properties.properties.addError}
        availableCount={properties.properties.availableNotes.length}
        busy={properties.properties.busy}
        embedded={properties.properties.embedded}
        onAdd={(isCloseAfter): void => {
          void properties.properties.add(isCloseAfter);
        }}
        ready={
          !properties.properties.loading && !properties.properties.loadError
        }
        selectedCount={properties.properties.selection.selectedIds.size}
        singleSelect={properties.properties.singleSelect}
        visibleCount={properties.properties.visible.length}
      />
    );
  },
  showcaseNotePickerBodyPartsModuleSolid = {
    PickerActions,
    PickerCatalogRule,
    PickerFilterToolbar,
    PickerModeToggle,
    PickerNotice,
    PickerTable,
  };

export default showcaseNotePickerBodyPartsModuleSolid;
