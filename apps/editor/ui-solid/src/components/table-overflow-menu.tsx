/* oxlint-disable eslint/max-lines-per-function -- Component markup and controller setup keep the DOM contract and handlers together. */
import AnchoredPopover from "./anchored-popover";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import columnPickerModule from "./column-picker";
import decorativeSvgReference from "../lib/svg-a11y";

interface TableOverflowMenuProperties {
  readonly canResetView: boolean;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly disabledColumnKey: string | undefined;
  readonly onResetView?: () => void;
  readonly onToggleColumn: (key: string) => void;
  readonly resetTitle: string;
  readonly visibleColumnKeys: readonly string[];
}

type AnchoredPopoverProperties = Parameters<typeof AnchoredPopover>[0];
type OverflowTriggerArguments = Parameters<
  AnchoredPopoverProperties["renderTrigger"]
>[0];

const { ColumnMenuBody } = columnPickerModule,
  OverflowMenuGlyph = function OverflowMenuGlyph(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        ref={decorativeSvgReference}
        fill="none"
        height="15"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="2"
        viewBox="0 0 24 24"
        width="15"
      >
        <circle cx="5" cy="12" r="1.4" />
        <circle cx="12" cy="12" r="1.4" />
        <circle cx="19" cy="12" r="1.4" />
      </svg>
    );
  },
  OverflowTrigger = function OverflowTrigger(
    properties: OverflowTriggerArguments,
  ): JSX.Element {
    return (
      <button
        {...properties.triggerProps}
        aria-label="View options"
        class={[
          "button table-overflow-toggle",
          { "table-columns-toggle--open": properties.open() },
        ]}
        title="View options"
        type="button"
      >
        <OverflowMenuGlyph />
      </button>
    );
  },
  OverflowResetButton = function OverflowResetButton(properties: {
    readonly close: () => void;
    readonly properties: TableOverflowMenuProperties;
  }): JSX.Element {
    return (
      <Show when={properties.properties.canResetView}>
        <button
          class="table-overflow-reset"
          onClick={(): void => {
            properties.properties.onResetView?.();
            properties.close();
          }}
          title={properties.properties.resetTitle}
          type="button"
        >
          Reset view
        </button>
      </Show>
    );
  },
  OverflowMenuContent = function OverflowMenuContent(properties: {
    readonly close: () => void;
    readonly properties: TableOverflowMenuProperties;
  }): JSX.Element {
    return (
      <>
        <OverflowResetButton
          close={properties.close}
          properties={properties.properties}
        />
        <ColumnMenuBody
          columns={properties.properties.columns}
          disabledColumnKey={properties.properties.disabledColumnKey}
          onToggle={properties.properties.onToggleColumn}
          visibleColumnKeys={properties.properties.visibleColumnKeys}
        />
      </>
    );
  },
  renderOverflowTrigger = function renderOverflowTrigger(
    arguments_: OverflowTriggerArguments,
  ): JSX.Element {
    return <OverflowTrigger {...arguments_} />;
  },
  TableOverflowMenu = function TableOverflowMenu(
    properties: TableOverflowMenuProperties,
  ): JSX.Element {
    return (
      <AnchoredPopover
        align="end"
        initialFocus={(panel) =>
          panel.querySelector("button, input:not(:disabled)") ?? undefined
        }
        panelClass="table-columns-menu table-overflow-menu"
        panelLabel="View options"
        renderTrigger={renderOverflowTrigger}
      >
        {({ close }) => {
          const content = (
            <OverflowMenuContent close={close} properties={properties} />
          );
          return content;
        }}
      </AnchoredPopover>
    );
  };

export default TableOverflowMenu;
