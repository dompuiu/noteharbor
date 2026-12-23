import type DomainTypes from "../types/domain";
import type SlideshowPreviewTypes from "./slideshow-preview-types";
import noteLabelsModule from "./note-labels";

type PreviewItem = SlideshowPreviewTypes["PreviewItem"];

// The slide asks for a right-sized WebP preview (the server caches it), not
// The multi-MB original the popover opens. The width also makes the preview a
// Distinct cache entry from the full scan.
const { getNoteDisplayLabel } = noteLabelsModule,
  SLIDE_PREVIEW_WIDTH = 1600,
  imageQuerySeparator = function imageQuerySeparator(path: string): string {
    if (path.includes("?")) {
      return "&";
    }
    return "?";
  },
  imageVersionParameters = function imageVersionParameters(
    version: string | undefined,
    width: number | undefined,
  ): readonly string[] {
    const parameters: string[] = [];

    if (version !== undefined && version !== "") {
      parameters.push(`v=${encodeURIComponent(version)}`);
    }

    if (width !== undefined && width !== 0) {
      parameters.push(`w=${width}`);
    }

    return parameters;
  },
  versionedImagePath = function versionedImagePath(
    path: string | undefined,
    version: string | undefined,
    width?: number,
  ): string | undefined {
    if (path === undefined || path === "") {
      return undefined;
    }

    const separator = imageQuerySeparator(path),
      parameters = imageVersionParameters(version, width);

    if (parameters.length > 0) {
      return `${path}${separator}${parameters.join("&")}`;
    }
    return path;
  },
  pickImage = function pickImage(
    note: DomainTypes.Note,
    {
      type,
      variant = "full",
      width,
    }: {
      readonly type: string;
      readonly variant?: string;
      readonly width?: number;
    },
  ): string | undefined {
    const imagePath =
      note.images.find(
        (image) => image.type === type && image.variant === variant,
      )?.localPath ?? undefined;

    return versionedImagePath(imagePath, note.updated_at, width);
  },
  // The final segment of an image URL, for naming a file to the reader. Plates
  // And popover scans both carry version and preview queries, and the full path
  // Is noise: the file name is the one detail that helps a collector find the
  // Scan on disk. An unknown name stays empty; callers that must name something
  // Pass their own fallback.
  fileNameFromPath = function fileNameFromPath(
    path: string | undefined,
  ): string {
    const segments = (path ?? "")
        .split(/[?#]/, 1)[0]
        .split("/")
        .filter(Boolean),
      name = segments.at(-1) ?? "";

    try {
      return decodeURIComponent(name);
    } catch {
      return name;
    }
  },
  getPreviewItems = function getPreviewItems(
    note: DomainTypes.Note,
    {
      includeMissingSides = false,
    }: { readonly includeMissingSides?: boolean } = {},
  ): readonly PreviewItem[] {
    const items: PreviewItem[] = [],
      frontFull = pickImage(note, { type: "front" }),
      backFull = pickImage(note, { type: "back" }),
      frontThumb =
        pickImage(note, { type: "front", variant: "thumbnail" }) ?? frontFull,
      backThumb =
        pickImage(note, { type: "back", variant: "thumbnail" }) ?? backFull,
      frontSlide =
        pickImage(note, {
          type: "front",
          width: SLIDE_PREVIEW_WIDTH,
        }) ?? frontThumb,
      backSlide =
        pickImage(note, {
          type: "back",
          width: SLIDE_PREVIEW_WIDTH,
        }) ?? backThumb,
      noteLabel = getNoteDisplayLabel(note),
      frontItem: PreviewItem = {
        alt: `${noteLabel}, Front`,
        kind: "front",
        label: "Front",
        // `src` stays the full scan for the popover; `slide` is the right-sized
        // Plate the room paints.
        slide: frontSlide ?? frontFull,
        src: frontFull ?? frontThumb,
        thumb: frontThumb ?? frontFull,
      },
      backItem: PreviewItem = {
        alt: `${noteLabel}, Back`,
        kind: "back",
        label: "Back",
        slide: backSlide ?? backFull,
        src: backFull ?? backThumb,
        thumb: backThumb ?? backFull,
      };

    if (
      (frontItem.src !== undefined && frontItem.src !== "") ||
      includeMissingSides
    ) {
      items.push(frontItem);
    }

    if (
      (backItem.src !== undefined && backItem.src !== "") ||
      includeMissingSides
    ) {
      items.push(backItem);
    }

    if (items.length === 0) {
      items.push({
        alt: `${noteLabel} preview unavailable`,
        kind: "missing",
        label: "No image",
        slide: undefined,
        src: undefined,
        thumb: undefined,
      });
    }

    return items;
  },
  slideshowPreviewItemsModule = {
    fileNameFromPath,
    getPreviewItems,
  };

export default slideshowPreviewItemsModule;
