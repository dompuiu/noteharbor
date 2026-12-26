"use no memo";

import type BulkTagTypes from "./bulk-tag-model.types";
import type { JSX } from "react";

type BulkTagRowProperties = BulkTagTypes["bulkTagRowProperties"];
type BulkTagListSectionProperties =
  BulkTagTypes["bulkTagListSectionProperties"];

interface BulkTagRowChildProperties {
  readonly properties: BulkTagRowProperties;
}

const bulkTagRowClassName = function bulkTagRowClassName(
    isStaged: boolean,
  ): string {
    if (isStaged) {
      return "bulk-tag-row is-staged";
    }
    return "bulk-tag-row";
  },
  bulkTagCountClassName = function bulkTagCountClassName(
    isAll: boolean,
  ): string {
    if (isAll) {
      return "bulk-tag-count is-all";
    }
    return "bulk-tag-count";
  },
  BulkTagRemoveIcon = function BulkTagRemoveIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        height="12"
        viewBox="0 0 24 24"
        width="12"
      >
        <path
          d="M6 6l12 12M18 6L6 18"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );
  },
  BulkTagRowCount = function BulkTagRowCount({
    properties,
  }: BulkTagRowChildProperties): JSX.Element {
    const { row, selectedCount } = properties;
    return (
      <span
        aria-label={`${row.count} of ${selectedCount} notes`}
        className={bulkTagCountClassName(row.count === selectedCount)}
      >
        {row.count}/{selectedCount}
      </span>
    );
  },
  BulkTagUndoButton = function BulkTagUndoButton({
    properties,
  }: BulkTagRowChildProperties): JSX.Element {
    const { onUnstageRemoval, row } = properties;
    return (
      <button
        aria-label={`Undo removal of ${row.name}`}
        className="bulk-tag-undo"
        onClick={() => {
          onUnstageRemoval(row.key);
        }}
        type="button"
      >
        undo
      </button>
    );
  },
  BulkTagRemoveButton = function BulkTagRemoveButton({
    properties,
  }: BulkTagRowChildProperties): JSX.Element {
    const { onStageRemoval, row } = properties;
    return (
      <button
        aria-label={`Remove ${row.name} from the selected notes`}
        className="bulk-tag-remove"
        onClick={() => {
          onStageRemoval(row.key);
        }}
        type="button"
      >
        <BulkTagRemoveIcon />
      </button>
    );
  },
  BulkTagRow = function BulkTagRow(
    properties: BulkTagRowProperties,
  ): JSX.Element {
    return (
      <li className={bulkTagRowClassName(properties.staged)}>
        <span className="bulk-tag-name">{properties.row.name}</span>
        <BulkTagRowCount properties={properties} />
        {properties.staged && <BulkTagUndoButton properties={properties} />}
        {!properties.staged && <BulkTagRemoveButton properties={properties} />}
      </li>
    );
  },
  buildBulkTagRowProperties = function buildBulkTagRowProperties(
    properties: BulkTagListSectionProperties,
    row: BulkTagRowProperties["row"],
  ): BulkTagRowProperties {
    return {
      onStageRemoval: properties.onStageRemoval,
      onUnstageRemoval: properties.onUnstageRemoval,
      row,
      selectedCount: properties.selectedCount,
      staged: properties.stagedRemove.includes(row.key),
    };
  },
  BulkTagRowsList = function BulkTagRowsList(
    properties: BulkTagListSectionProperties,
  ): JSX.Element {
    return (
      <ul className="bulk-tag-rows">
        {properties.rows.map((row) => {
          const returnValue = (
            <BulkTagRow
              {...buildBulkTagRowProperties(properties, row)}
              key={row.key}
            />
          );
          return returnValue;
        })}
      </ul>
    );
  },
  BulkTagListSection = function BulkTagListSection(
    properties: BulkTagListSectionProperties,
  ): JSX.Element {
    return (
      <section className="bulk-tag-section">
        <div className="bulk-tag-section-heading">
          <span className="bulk-panel-label">On these notes</span>
          <span className="bulk-tag-hint">count = how many carry it</span>
        </div>
        {properties.rows.length > 0 && <BulkTagRowsList {...properties} />}
        {properties.rows.length === 0 && (
          <p className="bulk-tag-empty">The selection carries no tags yet.</p>
        )}
      </section>
    );
  };

export default BulkTagListSection;
