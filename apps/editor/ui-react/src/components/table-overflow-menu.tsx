import AnchoredPopover from "./anchored-popover";
import type AnchoredPopoverTypes from "./anchored-popover.types";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import columnPickerModule from "./column-picker";

interface TableOverflowMenuProperties {
  readonly canResetView: boolean;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly disabledColumnKey: string | undefined;
  readonly onResetView?: () => void;
  readonly onToggleColumn: (key: string) => void;
  readonly resetTitle: string;
  readonly visibleColumnKeys: readonly string[];
}

interface OverflowTriggerProperties {
  readonly renderArguments: AnchoredPopoverTypes["AnchoredPopoverRenderArguments"];
}

interface OverflowMenuContentProperties {
  readonly close: () => void;
  readonly properties: TableOverflowMenuProperties;
}

interface OverflowResetButtonProperties {
  readonly close: () => void;
  readonly properties: TableOverflowMenuProperties;
}

// The compact rail's one menu (container < 960px): Reset view and the column
// Choices travel together once the trailing cluster is out of words. The two
// Controls are the same components the wide rail shows, so nothing about
// Resetting a view or toggling a column changes with the width.
const { ColumnMenuBody } = columnPickerModule,
  OverflowMenuGlyph = function OverflowMenuGlyph(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="15"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        width="15"
      >
        <circle cx="5" cy="12" r="1.4" />
        <circle cx="12" cy="12" r="1.4" />
        <circle cx="19" cy="12" r="1.4" />
      </svg>
    );
  },
  overflowToggleClassName = function overflowToggleClassName(
    isOpen: boolean,
  ): string {
    if (isOpen) {
      return " table-columns-toggle--open";
    }
    return "";
  },
  OverflowTrigger = function OverflowTrigger({
    renderArguments,
  }: OverflowTriggerProperties): JSX.Element {
    return (
      <button
        {...renderArguments.triggerProps}
        aria-label="View options"
        className={`button table-overflow-toggle${overflowToggleClassName(renderArguments.open)}`}
        title="View options"
        type="button"
      >
        <OverflowMenuGlyph />
      </button>
    );
  },
  createResetClickHandler = function createResetClickHandler(
    onResetView: (() => void) | undefined,
    close: () => void,
  ): () => void {
    return (): void => {
      onResetView?.();
      close();
    };
  },
  OverflowResetButton = function OverflowResetButton({
    close,
    properties,
  }: OverflowResetButtonProperties): JSX.Element | undefined {
    if (!properties.canResetView) {
      return undefined;
    }
    return (
      <button
        className="table-overflow-reset"
        onClick={createResetClickHandler(properties.onResetView, close)}
        title={properties.resetTitle}
        type="button"
      >
        Reset view
      </button>
    );
  },
  OverflowMenuContent = function OverflowMenuContent({
    close,
    properties,
  }: OverflowMenuContentProperties): JSX.Element {
    return (
      <>
        <OverflowResetButton close={close} properties={properties} />
        <ColumnMenuBody
          columns={properties.columns}
          disabledColumnKey={properties.disabledColumnKey}
          onToggle={properties.onToggleColumn}
          visibleColumnKeys={properties.visibleColumnKeys}
        />
      </>
    );
  },
  renderOverflowTrigger = function renderOverflowTrigger(
    renderArguments: AnchoredPopoverTypes["AnchoredPopoverRenderArguments"],
  ): JSX.Element {
    return <OverflowTrigger renderArguments={renderArguments} />;
  },
  renderOverflowContent = function renderOverflowContent(
    properties: TableOverflowMenuProperties,
    arguments_: { readonly close: () => void },
  ): JSX.Element {
    return (
      <OverflowMenuContent close={arguments_.close} properties={properties} />
    );
  },
  TableOverflowMenu = function TableOverflowMenu(
    properties: TableOverflowMenuProperties,
  ): JSX.Element {
    return (
      <AnchoredPopover
        align="end"
        panelClass="table-columns-menu table-overflow-menu"
        initialFocus={(panel) =>
          panel.querySelector("button, input:not(:disabled)") ?? undefined
        }
        panelLabel="View options"
        renderTrigger={renderOverflowTrigger}
      >
        {(arguments_) => renderOverflowContent(properties, arguments_)}
      </AnchoredPopover>
    );
  };

export default TableOverflowMenu;
