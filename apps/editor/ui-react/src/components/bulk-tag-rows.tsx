import type BulkTagTypes from "./bulk-tag-model.types";
import type { JSX } from "react";

type BulkTagRowProperties = BulkTagTypes["bulkTagRowProperties"];
type BulkTagListSectionProperties =
  BulkTagTypes["bulkTagListSectionProperties"];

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
  BulkTagRow = function BulkTagRow({
    onStageRemoval,
    onUnstageRemoval,
    row,
    selectedCount,
    staged,
  }: BulkTagRowProperties): JSX.Element {
    const rowClassName = bulkTagRowClassName(staged),
      countClassName = bulkTagCountClassName(row.count === selectedCount);

    return (
      <li className={rowClassName}>
        <span className="bulk-tag-name">{row.name}</span>
        <span
          aria-label={`${row.count} of ${selectedCount} notes`}
          className={countClassName}
        >
          {row.count}/{selectedCount}
        </span>
        {staged && (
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
        )}
        {!staged && (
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
        )}
      </li>
    );
  },
  BulkTagListSection = function BulkTagListSection({
    onStageRemoval,
    onUnstageRemoval,
    rows,
    selectedCount,
    stagedRemove,
  }: BulkTagListSectionProperties): JSX.Element {
    return (
      <section className="bulk-tag-section">
        <div className="bulk-tag-section-heading">
          <span className="bulk-panel-label">On these notes</span>
          <span className="bulk-tag-hint">count = how many carry it</span>
        </div>
        {rows.length > 0 && (
          <ul className="bulk-tag-rows">
            {rows.map((row) => {
              const returnValue = (
                <BulkTagRow
                  key={row.key}
                  onStageRemoval={onStageRemoval}
                  onUnstageRemoval={onUnstageRemoval}
                  row={row}
                  selectedCount={selectedCount}
                  staged={stagedRemove.includes(row.key)}
                />
              );
              return returnValue;
            })}
          </ul>
        )}
        {rows.length === 0 && (
          <p className="bulk-tag-empty">The selection carries no tags yet.</p>
        )}
      </section>
    );
  };

export default BulkTagListSection;
