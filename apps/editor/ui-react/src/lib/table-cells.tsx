import type DomainTypes from "../types/domain";
import tableCellsHighlightModule from "./table-cells-highlight";
import tableCellsStickyModule from "./table-cells-sticky";

// Header and body cells build their classes from the same column model, so a
// Compact column keeps one content box and one alignment in both places.
const { stickyCellAttributes } = tableCellsStickyModule,
  { compileHighlightTerms, highlightTerms } = tableCellsHighlightModule,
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
  cellClass = function cellClass(column: DomainTypes.TableColumn): string {
    const classes = [
      alignmentClass(column),
      optionalClass(Boolean(column.key), `table-col-${column.key}`),
      columnKindClass(column.kind),
      optionalClass(column.isTags, "tags-column"),
    ].filter(Boolean);
    return classes.join(" ");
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
