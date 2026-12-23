import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import type NotesTableViewTypes from "./notes-table-view-types";
import tableFilterChipsModule from "../lib/table-filter-chips";

type ChipLayoutData = NotesTableViewTypes["chipLayoutData"];

const { computeFilterChipBudget, filterChipUnits } = tableFilterChipsModule,
  rowHeightEstimate = 45,
  tableGutterWidth = 14,
  // The rail's controls stop trying to keep their words below this card width
  // And slide into the one overflow menu. It mirrors the stylesheet's
  // `@container table-shell (max-width: 959px)` check, the same content box, so
  // The menu mounts exactly when the standalone view controls hide.
  compactRailWidth = 959,
  defaultResetTitle = "Clears filters, sort and selection — keeps your columns",
  emptyTableRow = function emptyTableRow(
    emptyView: boolean | undefined,
    emptyContent: LockedReactNode,
    totalColumnCount: number,
  ): JSX.Element | undefined {
    if (emptyView !== true) {
      return undefined;
    }
    return (
      <tr className="table-empty-row">
        <td className="table-empty-cell" colSpan={totalColumnCount}>
          <div className="table-empty-frame">{emptyContent}</div>
        </td>
      </tr>
    );
  },
  resolveChipLayout = function resolveChipLayout(
    conditions: readonly DomainTypes.FilterCondition[],
    railWidth: number | undefined,
    railActionsWidth: number | undefined,
  ): ChipLayoutData {
    const chipUnits = filterChipUnits(conditions),
      chipLayout = computeFilterChipBudget({
        actionsWidth: railActionsWidth,
        railWidth,
        units: chipUnits,
      });
    return { chipLayout, chipUnits };
  },
  notesTableViewHelpersModule = {
    compactRailWidth,
    defaultResetTitle,
    emptyTableRow,
    resolveChipLayout,
    rowHeightEstimate,
    tableGutterWidth,
  };

export default notesTableViewHelpersModule;
