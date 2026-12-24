import type { CSSProperties } from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";

type StickyStyle = CSSProperties & Readonly<Record<string, string>>;

interface StickyColumnKeys {
  readonly firstPinnedEndColumnKey: string | undefined;
  readonly lastStickyColumnKey: string | undefined;
}

interface StickyAttributeOptions extends StickyColumnKeys {
  readonly stickyLeftByColumn: Readonly<Record<string, number>>;
  readonly stickyRightByColumn?: Readonly<Record<string, number>>;
}

const optionalClass = function optionalClass(
    isActive: boolean,
    elementClass: string,
  ): string | undefined {
    if (isActive) {
      return elementClass;
    }
    return undefined;
  },
  joinClasses = function joinClasses(
    names: readonly (string | undefined)[],
  ): string {
    return names.filter(Boolean).join(" ");
  },
  // A pinned column keeps its identity block in place while the columns scrolled
  // Under it carry the shadow that marks the end of that block. The row model
  // Needs the class alone, a header needs the class and the offset together, and
  // Both read the same pinning data, so the composition lives in one place.
  // Columns pinned to the end (`pin: "end"`, the row actions) read the mirrored
  // Names so the stylesheet can treat the two edges separately.
  pinnedEndClassName = function pinnedEndClassName(
    column: DomainTypes.TableColumn,
    baseClassName: string,
    keys: StickyColumnKeys,
  ): string {
    const endClassName = optionalClass(
      column.key === keys.firstPinnedEndColumnKey,
      "table-sticky-end-right",
    );
    return joinClasses([
      baseClassName,
      "table-sticky-cell",
      "table-sticky-cell--end",
      endClassName,
    ]);
  },
  stickyStartClassName = function stickyStartClassName(
    column: DomainTypes.TableColumn,
    baseClassName: string,
    keys: StickyColumnKeys,
  ): string {
    const stickyClassName = optionalClass(
      column.key === keys.lastStickyColumnKey,
      "table-sticky-end",
    );
    return joinClasses([baseClassName, "table-sticky-cell", stickyClassName]);
  },
  stickyCellClass = function stickyCellClass(
    column: DomainTypes.TableColumn,
    baseClassName: string,
    keys: StickyColumnKeys,
  ): string {
    if (column.pin === "end") {
      return pinnedEndClassName(column, baseClassName, keys);
    }
    if (!column.sticky) {
      return baseClassName;
    }
    return stickyStartClassName(column, baseClassName, keys);
  },
  stickyCellStyle = function stickyCellStyle(
    column: DomainTypes.TableColumn,
    stickyLeftByColumn: Readonly<Record<string, number>>,
    stickyRightByColumn?: Readonly<Record<string, number>>,
  ): StickyStyle | undefined {
    if (column.pin === "end") {
      return {
        "--table-sticky-right": `${stickyRightByColumn?.[column.key] ?? 0}px`,
      };
    }
    if (!column.sticky) {
      return undefined;
    }
    return {
      "--table-sticky-left": `${stickyLeftByColumn[column.key] ?? 0}px`,
    };
  },
  stickyCellAttributes = function stickyCellAttributes(
    column: DomainTypes.TableColumn,
    baseClassName: string,
    options: StickyAttributeOptions,
  ): TableViewTypes.StickyCellAttributes {
    if (column.pin !== "end" && !column.sticky) {
      if (baseClassName) {
        return { elementClass: baseClassName };
      }
      return {};
    }
    return {
      elementClass: stickyCellClass(column, baseClassName, options),
      style: stickyCellStyle(
        column,
        options.stickyLeftByColumn,
        options.stickyRightByColumn,
      ),
    };
  },
  tableCellsStickyModule = {
    stickyCellAttributes,
  };

export default tableCellsStickyModule;
