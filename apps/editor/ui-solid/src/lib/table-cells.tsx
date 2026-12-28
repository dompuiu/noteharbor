import type DomainTypes from "../types/domain";
import highlightModule from "./table-cells-highlight";
import stickyModule from "./table-cells-sticky";

const alignClass = (column: DomainTypes.TableColumn | undefined): string =>
    `align-${column?.align ?? "left"}`,
  kindClass = function kindClass(
    kind: DomainTypes.TableColumn["kind"],
  ): string {
    const names: Record<DomainTypes.TableColumn["kind"], string> = {
      actions: "table-actions-cell",
      data: "",
      order: "table-order-cell",
      reorder: "drag-cell",
      selection: "",
      thumbnail: "table-thumb-cell",
    };
    return names[kind];
  },
  withVersion = function withVersion(
    path: string | undefined,
    version: string | undefined,
  ): string | undefined {
    if (path === undefined || path.length === 0) {
      return undefined;
    }
    if (version === undefined || version.length === 0) {
      return path;
    }
    let separator = "?";
    if (path.includes("?")) {
      separator = "&";
    }
    return `${path}${separator}v=${encodeURIComponent(version)}`;
  },
  imagePath = function imagePath(
    note: DomainTypes.Note,
    type: string,
    variant: string,
  ): string | undefined {
    const record = note.images.find(
      (image) => image.type === type && image.variant === variant,
    );
    return withVersion(record?.localPath, note.updated_at);
  },
  thumbnailPath = function thumbnailPath(
    note: DomainTypes.Note,
  ): string | undefined {
    for (const [type, variant] of [
      ["front", "thumbnail"],
      ["front", "full"],
      ["back", "thumbnail"],
      ["back", "full"],
    ] as const) {
      const found = imagePath(note, type, variant);
      if (found !== undefined) {
        return found;
      }
    }
    return undefined;
  },
  cellClass = function cellClass(column: DomainTypes.TableColumn): string {
    const classes = [alignClass(column)],
      kind = kindClass(column.kind);
    if (column.key.length > 0) {
      classes.push(`table-col-${column.key}`);
    }
    if (kind.length > 0) {
      classes.push(kind);
    }
    if (column.isTags) {
      classes.push("tags-column");
    }
    return classes.join(" ");
  },
  tableCellsModule = {
    cellClass,
    compileHighlightTerms: highlightModule.compileHighlightTerms,
    highlightTerms: highlightModule.highlightTerms,
    noteThumbnailPath: thumbnailPath,
    stickyCellAttributes: stickyModule.stickyCellAttributes,
    versionedImagePath: withVersion,
  };

export default tableCellsModule;
