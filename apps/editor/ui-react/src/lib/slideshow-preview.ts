import type DomainTypes from "../types/domain";
import noteLabelsModule from "./note-labels";

type PreviewItemKind = "front" | "back" | "missing";

interface PreviewItem {
  readonly alt: string;
  readonly kind: PreviewItemKind;
  readonly label: string;
  readonly src: string | undefined;
  readonly slide: string | undefined;
  readonly thumb: string | undefined;
}

interface PreviewSequenceItem extends PreviewItem {
  readonly note: DomainTypes.Note;
}

// The slide asks for a right-sized WebP preview (the server caches it), not
// The multi-MB original the popover opens. The width also makes the preview a
// Distinct cache entry from the full scan.
const { getNoteDisplayLabel, getNoteTitle } = noteLabelsModule,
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
  mappedCollectionName = function mappedCollectionName(
    note: DomainTypes.Note | undefined,
    collectionNames: Readonly<Record<number, string>> | undefined,
  ): string {
    const collectionId = note?.collection_id;

    if (collectionId == undefined) {
      return "";
    }

    return (collectionNames?.[collectionId] ?? "").trim();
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
  // The popover always names the note's own collection: the row's own name when
  // The source carries one (All notes), the caller's id map next (a Showcase),
  // And the screen's set label last.
  resolveNoteCollectionName = function resolveNoteCollectionName(
    note: DomainTypes.Note | undefined,
    collectionNames: Readonly<Record<number, string>> | undefined,
    collectionName: string,
  ): string {
    const ownName = (note?.collection_name ?? "").trim();

    if (ownName) {
      return ownName;
    }

    {
      const mappedName = mappedCollectionName(note, collectionNames);

      if (mappedName) {
        return mappedName;
      }

      return collectionName.trim();
    }
  },
  // The flattened image sequence the popover pages through: front/back for every
  // Note, in slide order. It is only built while a preview is open: a walk over
  // The room must not rebuild an entry for every note each time a note detail
  // Arrives.
  getPreviewSequence = function getPreviewSequence(
    notes: readonly DomainTypes.Note[],
    previewKind: string | undefined,
  ): readonly PreviewSequenceItem[] {
    if (previewKind === undefined || previewKind === "") {
      return [];
    }

    const sequence: PreviewSequenceItem[] = [];

    for (const entry of notes) {
      const items = getPreviewItems(entry, { includeMissingSides: true });

      for (const item of items) {
        sequence.push({ ...item, note: entry });
      }
    }

    return sequence;
  },
  findPreviewIndex = function findPreviewIndex(
    sequence: readonly PreviewSequenceItem[],
    note: DomainTypes.Note | undefined,
    previewKind: string | undefined,
  ): number {
    if (previewKind === undefined || previewKind === "" || note === undefined) {
      return -1;
    }

    return sequence.findIndex(
      (item) => item.note.id === note.id && item.kind === previewKind,
    );
  },
  getNeighbourNote = function getNeighbourNote(
    notes: readonly DomainTypes.Note[],
    currentIndex: number,
    offset: -1 | 1,
  ): DomainTypes.Note | undefined {
    const index = currentIndex + offset;

    if (index < 0 || index >= notes.length) {
      return undefined;
    }

    return notes[index];
  },
  // The next/previous slides are what a held arrow key reaches for. The walk
  // Stops at the ends, so an edge warms only the neighbour it can actually reach.
  getNeighbouringThumbs = function getNeighbouringThumbs(
    notes: readonly DomainTypes.Note[],
    currentIndex: number,
  ): readonly string[] {
    const urls: string[] = [];

    for (const offset of [-1, 1] as const) {
      const entry = getNeighbourNote(notes, currentIndex, offset);

      if (!entry) {
        continue;
      }

      for (const item of getPreviewItems(entry)) {
        if (item.thumb !== undefined && item.thumb !== "") {
          urls.push(item.thumb);
        }
      }
    }

    return urls;
  },
  getNoteAnnouncement = function getNoteAnnouncement(
    note: DomainTypes.Note | undefined,
    currentIndex: number,
    total: number,
  ): string {
    if (!note) {
      return "";
    }

    const denomination = (note.denomination ?? "").trim();
    return `note ${currentIndex + 1} of ${total}, ${denomination || "Untitled note"}`;
  },
  getSlideshowTitle = function getSlideshowTitle(
    note: DomainTypes.Note | undefined,
  ): string {
    if (note) {
      return getNoteTitle(note);
    }
    return "Note slideshow";
  },
  getWalkProgressCopy = function getWalkProgressCopy(total: number): string {
    let text = "notes";
    if (total === 1) {
      text = "note";
    }
    return `Collection · walking ${total} ${text}`;
  },
  slideshowPreviewModule = {
    fileNameFromPath,
    findPreviewIndex,
    getNeighbourNote,
    getNeighbouringThumbs,
    getNoteAnnouncement,
    getPreviewItems,
    getPreviewSequence,
    getSlideshowTitle,
    getWalkProgressCopy,
    resolveNoteCollectionName,
  };

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type { PreviewItem, PreviewSequenceItem };

export default slideshowPreviewModule;
