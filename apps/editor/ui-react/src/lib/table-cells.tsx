import type { CSSProperties, ReactNode } from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import textValue from "./text";

type StickyStyle = CSSProperties & Readonly<Record<string, string>>;

// Header and body cells build their classes from the same column model, so a
// Compact column keeps one content box and one alignment in both places.
const highlightPatternCacheLimit = 200,
  // A filter query is one set of terms, and every visible row marks it in every
  // Cell that matched. Compiling the expression per cell is the expensive part,
  // So compiled patterns are kept here, bounded, and shared by every cell of
  // The same query. Insertion order is the eviction order: a cleared cache only
  // Costs a recompile on the next row.
  highlightPatternCache = new Map<string, RegExp>(),
  tableThumbnailSlots: readonly (readonly [string, string])[] = [
    ["front", "thumbnail"],
    ["front", "full"],
    ["back", "thumbnail"],
    ["back", "full"],
  ],
  // Alignment travels with the column model (`align`: text left, display order
  // Right, selection/thumbnail/actions centered) and is emitted as a class on
  // Every header and body cell. The stylesheet owns the actual text-align, so
  // Hidden and reordered columns cannot drift out of alignment.
  alignmentClass = function alignmentClass(
    column: DomainTypes.TableColumn | undefined,
  ): string {
    return `align-${column?.align ?? "left"}`;
  },
  escapeRegExp = function escapeRegExp(value: string): string {
    // eslint-disable-next-line unicorn/prefer-string-raw -- literal replacement satisfies unicorn-js/no-unsafe-string-replacement
    return value.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");
  },
  optionalClass = function optionalClass(
    isActive: boolean,
    elementClass: string,
  ): string | undefined {
    if (isActive) {
      return elementClass;
    }
    return undefined;
  },
  columnKindClass = function columnKindClass(
    kind: DomainTypes.TableColumn["kind"],
  ): string | undefined {
    if (kind === "reorder") {
      return "drag-cell";
    }
    if (kind === "order") {
      return "table-order-cell";
    }
    if (kind === "thumbnail") {
      return "table-thumb-cell";
    }
    if (kind === "actions") {
      return "table-actions-cell";
    }
    return undefined;
  },
  // A pinned column keeps its identity block in place while the columns scrolled
  // Under it carry the shadow that marks the end of that block. The row model
  // Needs the class alone, a header needs the class and the offset together, and
  // Both read the same pinning data, so the composition lives in one place.
  // Columns pinned to the end (`pin: "end"`, the row actions) read the mirrored
  // Names so the stylesheet can treat the two edges separately.
  stickyCellClass = function stickyCellClass(
    column: DomainTypes.TableColumn,
    baseClassName: string,
    {
      firstPinnedEndColumnKey,
      lastStickyColumnKey,
    }: {
      readonly firstPinnedEndColumnKey: string | undefined;
      readonly lastStickyColumnKey: string | undefined;
    },
  ): string {
    if (column.pin === "end") {
      const endClassName = optionalClass(
        column.key === firstPinnedEndColumnKey,
        "table-sticky-end-right",
      );
      return [
        baseClassName,
        "table-sticky-cell",
        "table-sticky-cell--end",
        endClassName,
      ]
        .filter(Boolean)
        .join(" ");
    }

    if (!column.sticky) {
      return baseClassName;
    }

    const stickyClassName = optionalClass(
      column.key === lastStickyColumnKey,
      "table-sticky-end",
    );
    return [baseClassName, "table-sticky-cell", stickyClassName]
      .filter(Boolean)
      .join(" ");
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
  versionedImagePath = function versionedImagePath(
    path: string | undefined,
    version: string | undefined,
  ): string | undefined {
    if (path === undefined || path === "") {
      return undefined;
    }

    let separator = "?";
    if (path.includes("?")) {
      separator = "&";
    }

    if (version !== undefined && version !== "") {
      return `${path}${separator}v=${encodeURIComponent(version)}`;
    }
    return path;
  },
  pickImage = function pickImage(
    note: DomainTypes.Note,
    type: string,
    variant = "full",
  ): string | undefined {
    const imagePath =
      note.images.find(
        (image) => image.type === type && image.variant === variant,
      )?.localPath ?? undefined;

    return versionedImagePath(imagePath, note.updated_at);
  },
  // The first image that exists in the order the table prefers: front thumbnail,
  // Then front full, then back thumbnail, then back full.
  pickFirstAvailableImage = function pickFirstAvailableImage(
    note: DomainTypes.Note,
    slots: readonly (readonly [string, string])[],
  ): { path: string; type: string; variant: string } | undefined {
    for (const [type, variant] of slots) {
      const imagePath = pickImage(note, type, variant);

      if (imagePath !== undefined && imagePath !== "") {
        return { path: imagePath, type, variant };
      }
    }

    return undefined;
  },
  buildHighlightPattern = function buildHighlightPattern(
    needles: readonly string[],
  ): RegExp {
    const cacheKey = needles.join("\0"),
      cached = highlightPatternCache.get(cacheKey);

    if (cached) {
      return cached;
    }

    {
      const pattern = new RegExp(
        `(${needles.map((needle) => escapeRegExp(needle)).join("|")})`,
        "gi",
      );

      if (highlightPatternCache.size >= highlightPatternCacheLimit) {
        highlightPatternCache.clear();
      }

      highlightPatternCache.set(cacheKey, pattern);
      return pattern;
    }
  },
  cellClass = function cellClass(column: DomainTypes.TableColumn): string {
    const classes = [
      alignmentClass(column),
      optionalClass(Boolean(column.key), `table-col-${column.key}`),
      columnKindClass(column.kind),
      optionalClass(column.isTags, "tags-column"),
    ].filter(Boolean);
    return classes.join(" ");
  },
  stickyCellAttributes = function stickyCellAttributes(
    column: DomainTypes.TableColumn,
    baseClassName: string,
    {
      firstPinnedEndColumnKey,
      lastStickyColumnKey,
      stickyLeftByColumn,
      stickyRightByColumn,
    }: {
      readonly firstPinnedEndColumnKey?: string;
      readonly lastStickyColumnKey: string | undefined;
      readonly stickyLeftByColumn: Readonly<Record<string, number>>;
      readonly stickyRightByColumn?: Readonly<Record<string, number>>;
    },
  ): TableViewTypes.StickyCellAttributes {
    if (column.pin !== "end" && !column.sticky) {
      if (baseClassName) {
        return { elementClass: baseClassName };
      }
      return {};
    }

    return {
      elementClass: stickyCellClass(column, baseClassName, {
        firstPinnedEndColumnKey,
        lastStickyColumnKey,
      }),
      style: stickyCellStyle(column, stickyLeftByColumn, stickyRightByColumn),
    };
  },
  // The matcher for a query, or undefined when there is nothing to mark — the empty
  // Case returns before any allocation so an unfiltered table pays nothing.
  compileHighlightTerms = function compileHighlightTerms(
    terms?: readonly string[],
  ): RegExp | undefined {
    const needles = [...new Set((terms ?? []).filter(Boolean).map(String))];
    needles.sort((left, right) => right.length - left.length);

    if (needles.length === 0) {
      return undefined;
    }

    return buildHighlightPattern(needles);
  },
  // Marks the terms a row matched, so a result set explains itself instead of
  // Leaving the collector to guess which field matched. The row model memoizes
  // The marks and the compiled matcher, so this runs when a filter changes rather
  // Than on every parent commit.
  highlightTerms = function highlightTerms(
    text: unknown,
    terms?: readonly string[],
  ): ReactNode {
    const raw = textValue(text ?? ""),
      pattern = compileHighlightTerms(terms);

    if (!pattern) {
      return raw;
    }

    {
      const parts = raw.split(pattern);

      if (parts.length === 1) {
        return raw;
      }

      return parts.map((part, index) => {
        if (index % 2 === 1) {
          return <mark key={index}>{part}</mark>;
        }
        return part;
      });
    }
  },
  // The one derivation of a note's table picture. The row model carries it for
  // Every note in the painted list; the screens that can talk about a note
  // Outside that list (a delete confirmation opened from the slideshow) ask for
  // It directly instead of keeping a second copy of the preference order.
  noteThumbnailPath = function noteThumbnailPath(
    note: DomainTypes.Note,
  ): string | undefined {
    return (
      pickFirstAvailableImage(note, tableThumbnailSlots)?.path ?? undefined
    );
  },
  tableCellsModule = {
    cellClass,
    compileHighlightTerms,
    highlightTerms,
    noteThumbnailPath,
    stickyCellAttributes,
    versionedImagePath,
  };

export default tableCellsModule;
