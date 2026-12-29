import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";

interface StickyColumnKeys {
  readonly firstPinnedEndColumnKey: string | undefined;
  readonly lastStickyColumnKey: string | undefined;
}

interface StickyAttributeOptions extends StickyColumnKeys {
  readonly stickyLeftByColumn: Readonly<Record<string, number>>;
  readonly stickyRightByColumn?: Readonly<Record<string, number>>;
}

const isPinnedEnd = function isPinnedEnd(
    column: DomainTypes.TableColumn,
  ): boolean {
    return column.pin === "end";
  },
  markerKeyFor = function markerKeyFor(
    isEnd: boolean,
    keys: Readonly<StickyColumnKeys>,
  ): string | undefined {
    if (isEnd) {
      return keys.firstPinnedEndColumnKey;
    }
    return keys.lastStickyColumnKey;
  },
  stickyClassNames = function stickyClassNames(
    column: DomainTypes.TableColumn,
    baseClassName: string,
    options: Readonly<StickyAttributeOptions>,
  ): string {
    const isEnd = isPinnedEnd(column),
      names = [baseClassName, "table-sticky-cell"];
    if (isEnd) {
      names.push("table-sticky-cell--end");
    }
    if (column.key === markerKeyFor(isEnd, options)) {
      if (isEnd) {
        names.push("table-sticky-end-right");
      } else {
        names.push("table-sticky-end");
      }
    }
    return names.filter(Boolean).join(" ");
  },
  styleFor = function styleFor(
    column: DomainTypes.TableColumn,
    options: Readonly<StickyAttributeOptions>,
  ): Readonly<Record<string, string>> {
    if (isPinnedEnd(column)) {
      const offset = options.stickyRightByColumn?.[column.key] ?? 0;
      return { "--table-sticky-right": `${String(offset)}px` };
    }
    const offset = options.stickyLeftByColumn[column.key] ?? 0;
    return { "--table-sticky-left": `${String(offset)}px` };
  },
  stickyCellAttributes = function stickyCellAttributes(
    column: DomainTypes.TableColumn,
    baseClassName: string,
    options: Readonly<StickyAttributeOptions>,
  ): TableViewTypes.StickyCellAttributes {
    if (!isPinnedEnd(column) && !column.sticky) {
      if (baseClassName.length > 0) {
        return { elementClass: baseClassName };
      }
      return {};
    }
    return {
      elementClass: stickyClassNames(column, baseClassName, options),
      style: styleFor(column, options),
    };
  },
  tableCellsStickyModule = {
    stickyCellAttributes,
  };

export default tableCellsStickyModule;
