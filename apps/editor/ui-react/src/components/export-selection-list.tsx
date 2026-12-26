"use no memo";

import type { JSX } from "react";

interface ExportSelectionListProperties {
  readonly disabled: boolean;
  readonly emptyText: string;
  readonly items: readonly {
    readonly id: number | string;
    readonly name: string;
  }[];
  readonly label: string;
  readonly onToggle: (id: number, isChecked: boolean) => void;
  readonly selectedIds: readonly number[];
  readonly help?: string;
}

interface ExportSelectionOptionProperties {
  readonly disabled: boolean;
  readonly item: {
    readonly id: number | string;
    readonly name: string;
  };
  readonly onToggle: (id: number, isChecked: boolean) => void;
  readonly selected: boolean;
}

const ExportSelectionOption = function ExportSelectionOption(
    options: ExportSelectionOptionProperties,
  ): JSX.Element {
    return (
      <label className="export-collection-option">
        <input
          checked={options.selected}
          disabled={options.disabled}
          onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
            options.onToggle(Number(options.item.id), event.target.checked);
          }}
          type="checkbox"
        />
        <span>{options.item.name}</span>
      </label>
    );
  },
  resolveSelectionContent = function resolveSelectionContent(
    properties: ExportSelectionListProperties,
  ): JSX.Element | JSX.Element[] {
    if (properties.items.length === 0) {
      return <p className="import-empty">{properties.emptyText}</p>;
    }
    return properties.items.map((item) => {
      const id = Number(item.id),
        returnValue = (
          <ExportSelectionOption
            disabled={properties.disabled}
            item={item}
            key={item.id}
            onToggle={properties.onToggle}
            selected={properties.selectedIds.includes(id)}
          />
        );
      return returnValue;
    });
  },
  ExportSelectionHeading = function ExportSelectionHeading(
    properties: ExportSelectionListProperties,
  ): JSX.Element {
    return (
      <span>
        {properties.label}
        <span className="import-count" aria-hidden="true">
          {properties.selectedIds.length}/{properties.items.length}
        </span>
      </span>
    );
  },
  ExportSelectionBox = function ExportSelectionBox({
    children,
    label,
  }: {
    readonly children: LockedReactNode;
    readonly label: string;
  }): JSX.Element {
    return (
      <div className="export-collection-list" role="group" aria-label={label}>
        {children}
      </div>
    );
  },
  ExportSelectionList = function ExportSelectionList(
    properties: ExportSelectionListProperties,
  ): JSX.Element {
    return (
      <div className="field-block">
        <ExportSelectionHeading {...properties} />
        <ExportSelectionBox label={properties.label}>
          {resolveSelectionContent(properties)}
        </ExportSelectionBox>
        {Boolean(properties.help) && (
          <p className="field-help">{properties.help}</p>
        )}
      </div>
    );
  };

export default ExportSelectionList;
