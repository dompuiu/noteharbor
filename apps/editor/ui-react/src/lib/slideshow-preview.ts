import type DomainTypes from "../types/domain";
import type SlideshowPreviewTypes from "./slideshow-preview-types";
import noteLabelsModule from "./note-labels";
import slideshowPreviewItemsModule from "./slideshow-preview-items";

type PreviewItem = SlideshowPreviewTypes["PreviewItem"];
type PreviewSequenceItem = SlideshowPreviewTypes["PreviewSequenceItem"];

const { getNoteTitle } = noteLabelsModule,
  { fileNameFromPath, getPreviewItems } = slideshowPreviewItemsModule,
  mappedCollectionName = function mappedCollectionName(
    note: DomainTypes.Note | undefined,
    collectionNames: Readonly<Record<number, string>> | undefined,
  ): string {
    const collectionId = note?.collection_id;

    if (collectionId === undefined) {
      return "";
    }

    return (collectionNames?.[collectionId] ?? "").trim();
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

      if (entry) {
        for (const item of getPreviewItems(entry)) {
          if (item.thumb !== undefined && item.thumb !== "") {
            urls.push(item.thumb);
          }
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
