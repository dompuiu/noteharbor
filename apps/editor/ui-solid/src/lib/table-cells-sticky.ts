import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";

interface StickyOptions {
  readonly firstPinnedEndColumnKey: string | undefined;
  readonly lastStickyColumnKey: string | undefined;
  readonly stickyLeftByColumn: Readonly<Record<string, number>>;
  readonly stickyRightByColumn: Readonly<Record<string, number>>;
}

const makeStyle = function makeStyle(
    left: number | undefined,
    right: number | undefined,
  ): Readonly<Record<string, string>> | undefined {
    if (left === undefined && right === undefined) {
      return undefined;
    }
    const style: Record<string, string> = {};
    if (left !== undefined) {
      style.left = `${String(left)}px`;
    }
    if (right !== undefined) {
      style.right = `${String(right)}px`;
    }
    return style;
  },
  stickyColumnState = function stickyColumnState(
    column: DomainTypes.TableColumn,
    options: Readonly<StickyOptions>,
  ): {
    readonly classes: readonly string[];
    readonly offset: number | undefined;
  } {
    if (!column.sticky) {
      return { classes: [], offset: undefined };
    }
    const classes = ["table-cell--sticky"];
    if (column.key === options.lastStickyColumnKey) {
      classes.push("table-cell--sticky-last");
    }
    return {
      classes,
      offset: options.stickyLeftByColumn[column.key] ?? 0,
    };
  },
  pinnedEndColumnState = function pinnedEndColumnState(
    column: DomainTypes.TableColumn,
    options: Readonly<StickyOptions>,
  ): {
    readonly classes: readonly string[];
    readonly offset: number | undefined;
  } {
    if (column.pin !== "end") {
      return { classes: [], offset: undefined };
    }
    const classes = ["table-cell--pinned-end"];
    if (column.key === options.firstPinnedEndColumnKey) {
      classes.push("table-cell--pinned-end-first");
    }
    return {
      classes,
      offset: options.stickyRightByColumn[column.key] ?? 0,
    };
  },
  stickyCellAttributes = function stickyCellAttributes(
    column: DomainTypes.TableColumn,
    elementClass: string,
    options: Readonly<StickyOptions>,
  ): TableViewTypes.StickyCellAttributes {
    const sticky = stickyColumnState(column, options),
      pinned = pinnedEndColumnState(column, options),
      classes = [elementClass, ...sticky.classes, ...pinned.classes];
    return {
      elementClass: classes.filter(Boolean).join(" "),
      style: makeStyle(sticky.offset, pinned.offset),
    };
  },
  tableCellsStickyModule = { stickyCellAttributes };

export default tableCellsStickyModule;
