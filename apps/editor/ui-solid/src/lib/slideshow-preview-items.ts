/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, import/no-named-export -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import type DomainTypes from "../types/domain";
import noteLabelsModule from "./note-labels";

interface PreviewItem {
  readonly alt: string;
  readonly kind: "front" | "back" | "missing";
  readonly label: string;
  readonly src: string | undefined;
  readonly slide: string | undefined;
  readonly thumb: string | undefined;
}
interface PreviewSequenceItem extends PreviewItem {
  readonly note: DomainTypes.Note;
}
interface PreviewItemsOptions {
  readonly includeMissingSides?: boolean;
}

const { getNoteDisplayLabel } = noteLabelsModule,
  SLIDE_PREVIEW_WIDTH = 1600,
  imageQuerySeparatorSolid = function imageQuerySeparatorSolid(
    pathSolid: string,
  ): string {
    if (pathSolid.includes("?")) {
      return "&";
    }
    return "?";
  },
  imageVersionParametersSolid = function imageVersionParametersSolid(
    versionSolid: string | undefined,
    widthSolid: number | undefined,
  ): readonly string[] {
    const parametersSolid: string[] = [];
    if (versionSolid !== undefined && versionSolid !== "") {
      parametersSolid.push(`v=${encodeURIComponent(versionSolid)}`);
    }
    if (widthSolid !== undefined && widthSolid !== 0) {
      parametersSolid.push(`w=${widthSolid}`);
    }
    return parametersSolid;
  },
  versionedImagePathSolid = function versionedImagePathSolid(
    pathSolid: string | undefined,
    versionSolid: string | undefined,
    widthSolid?: number,
  ): string | undefined {
    if (pathSolid === undefined || pathSolid === "") {
      return undefined;
    }
    const separatorSolid = imageQuerySeparatorSolid(pathSolid),
      parametersSolid = imageVersionParametersSolid(versionSolid, widthSolid);
    if (parametersSolid.length > 0) {
      return `${pathSolid}${separatorSolid}${parametersSolid.join("&")}`;
    }
    return pathSolid;
  },
  pickImageSolid = function pickImageSolid(
    noteSolid: DomainTypes.Note,
    optionsSolid: {
      readonly type: string;
      readonly variant?: string;
      readonly width?: number;
    },
  ): string | undefined {
    const imagePathSolid =
      noteSolid.images.find((imageSolid) => {
        return (
          imageSolid.type === optionsSolid.type &&
          imageSolid.variant === (optionsSolid.variant ?? "full")
        );
      })?.localPath ?? undefined;
    return versionedImagePathSolid(
      imagePathSolid,
      noteSolid.updated_at,
      optionsSolid.width,
    );
  },
  fileNameFromPathSolid = function fileNameFromPathSolid(
    pathSolid: string | undefined,
  ): string {
    const segmentsSolid = (pathSolid ?? "")
        .split(/[?#]/, 1)[0]
        .split("/")
        .filter(Boolean),
      nameSolid = segmentsSolid.at(-1) ?? "";
    try {
      return decodeURIComponent(nameSolid);
    } catch {
      return nameSolid;
    }
  },
  previewKindLabelSolid = function previewKindLabelSolid(
    kindSolid: "front" | "back",
  ): string {
    if (kindSolid === "front") {
      return "Front";
    }
    return "Back";
  },
  previewItemForSolid = function previewItemForSolid(
    noteSolid: DomainTypes.Note,
    noteLabelSolid: string,
    kindSolid: "front" | "back",
  ): PreviewItem {
    const fullSolid = pickImageSolid(noteSolid, { type: kindSolid }),
      thumbSolid =
        pickImageSolid(noteSolid, { type: kindSolid, variant: "thumbnail" }) ??
        fullSolid,
      slideSolid =
        pickImageSolid(noteSolid, {
          type: kindSolid,
          width: SLIDE_PREVIEW_WIDTH,
        }) ?? thumbSolid,
      labelSolid = previewKindLabelSolid(kindSolid);
    return {
      alt: `${noteLabelSolid}, ${labelSolid}`,
      kind: kindSolid,
      label: labelSolid,
      slide: slideSolid ?? fullSolid,
      src: fullSolid ?? thumbSolid,
      thumb: thumbSolid ?? fullSolid,
    };
  },
  doesPreviewItemHaveImageSolid = function doesPreviewItemHaveImageSolid(
    itemSolid: PreviewItem,
  ): boolean {
    return itemSolid.src !== undefined && itemSolid.src !== "";
  },
  missingPreviewItemSolid = function missingPreviewItemSolid(
    noteLabelSolid: string,
  ): PreviewItem {
    return {
      alt: `${noteLabelSolid} preview unavailable`,
      kind: "missing",
      label: "No image",
      slide: undefined,
      src: undefined,
      thumb: undefined,
    };
  },
  getPreviewItemsSolid = function getPreviewItemsSolid(
    noteSolid: DomainTypes.Note,
    { includeMissingSides = false }: PreviewItemsOptions = {},
  ): readonly PreviewItem[] {
    const noteLabelSolid = getNoteDisplayLabel(noteSolid),
      frontItemSolid = previewItemForSolid(noteSolid, noteLabelSolid, "front"),
      backItemSolid = previewItemForSolid(noteSolid, noteLabelSolid, "back"),
      itemsSolid: PreviewItem[] = [];
    if (doesPreviewItemHaveImageSolid(frontItemSolid) || includeMissingSides) {
      itemsSolid.push(frontItemSolid);
    }
    if (doesPreviewItemHaveImageSolid(backItemSolid) || includeMissingSides) {
      itemsSolid.push(backItemSolid);
    }
    if (itemsSolid.length === 0) {
      itemsSolid.push(missingPreviewItemSolid(noteLabelSolid));
    }
    return itemsSolid;
  },
  slideshowPreviewItemsModuleSolid = {
    fileNameFromPath: fileNameFromPathSolid,
    getPreviewItems: getPreviewItemsSolid,
  };

export type { PreviewItem, PreviewSequenceItem };
export default slideshowPreviewItemsModuleSolid;
