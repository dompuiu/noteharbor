/* oxlint-disable eslint/max-lines-per-function, eslint/one-var, eslint/sort-imports, import/no-named-export, unicorn-js/consistent-arrow-return-style, unicorn/prefer-export-from -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import type DomainTypes from "../types/domain";
import noteLabelsModule from "./note-labels";
import slideshowPreviewItemsModule, {
  type PreviewSequenceItem,
} from "./slideshow-preview-items";

const { getNoteTitle } = noteLabelsModule,
  { fileNameFromPath, getPreviewItems } = slideshowPreviewItemsModule,
  mappedCollectionNameSolid = function mappedCollectionNameSolid(
    noteSolid: DomainTypes.Note | undefined,
    collectionNamesSolid: Readonly<Record<number, string>> | undefined,
  ): string {
    const collectionIdSolid = noteSolid?.collection_id;
    if (collectionIdSolid === undefined) {
      return "";
    }
    return (collectionNamesSolid?.[collectionIdSolid] ?? "").trim();
  },
  resolveNoteCollectionNameSolid = function resolveNoteCollectionNameSolid(
    noteSolid: DomainTypes.Note | undefined,
    collectionNamesSolid: Readonly<Record<number, string>> | undefined,
    collectionNameSolid: string,
  ): string {
    const ownNameSolid = (noteSolid?.collection_name ?? "").trim();
    if (ownNameSolid) {
      return ownNameSolid;
    }
    const mappedNameSolid = mappedCollectionNameSolid(
      noteSolid,
      collectionNamesSolid,
    );
    if (mappedNameSolid) {
      return mappedNameSolid;
    }
    return collectionNameSolid.trim();
  },
  getPreviewSequenceSolid = function getPreviewSequenceSolid(
    notesSolid: readonly DomainTypes.Note[],
    previewKindSolid: string | undefined,
  ): readonly PreviewSequenceItem[] {
    if (previewKindSolid === undefined || previewKindSolid === "") {
      return [];
    }
    const sequenceSolid: PreviewSequenceItem[] = [];
    for (const entrySolid of notesSolid) {
      const itemsSolid = getPreviewItems(entrySolid, {
        includeMissingSides: true,
      });
      for (const itemSolid of itemsSolid) {
        sequenceSolid.push({ ...itemSolid, note: entrySolid });
      }
    }
    return sequenceSolid;
  },
  findPreviewIndexSolid = function findPreviewIndexSolid(
    sequenceSolid: readonly PreviewSequenceItem[],
    noteSolid: DomainTypes.Note | undefined,
    previewKindSolid: string | undefined,
  ): number {
    if (
      previewKindSolid === undefined ||
      previewKindSolid === "" ||
      noteSolid === undefined
    ) {
      return -1;
    }
    return sequenceSolid.findIndex(
      (itemSolid) =>
        itemSolid.note.id === noteSolid.id &&
        itemSolid.kind === previewKindSolid,
    );
  },
  getNeighbourNoteSolid = function getNeighbourNoteSolid(
    notesSolid: readonly DomainTypes.Note[],
    currentIndexSolid: number,
    offsetSolid: -1 | 1,
  ): DomainTypes.Note | undefined {
    const indexSolid = currentIndexSolid + offsetSolid;
    if (indexSolid < 0 || indexSolid >= notesSolid.length) {
      return undefined;
    }
    return notesSolid[indexSolid];
  },
  getNeighbouringItemSourcesSolid = function getNeighbouringItemSourcesSolid(
    notesSolid: readonly DomainTypes.Note[],
    currentIndexSolid: number,
    fieldSolid: "slide" | "thumb",
  ): readonly string[] {
    const urlsSolid: string[] = [];
    for (const offsetSolid of [-1, 1] as const) {
      const entrySolid = getNeighbourNoteSolid(
        notesSolid,
        currentIndexSolid,
        offsetSolid,
      );
      if (entrySolid) {
        for (const itemSolid of getPreviewItems(entrySolid)) {
          const sourceSolid = itemSolid[fieldSolid];
          if (sourceSolid !== undefined && sourceSolid !== "") {
            urlsSolid.push(sourceSolid);
          }
        }
      }
    }
    return urlsSolid;
  },
  getNeighbouringThumbsSolid = function getNeighbouringThumbsSolid(
    notesSolid: readonly DomainTypes.Note[],
    currentIndexSolid: number,
  ): readonly string[] {
    return getNeighbouringItemSourcesSolid(
      notesSolid,
      currentIndexSolid,
      "thumb",
    );
  },
  getNeighbouringSlidesSolid = function getNeighbouringSlidesSolid(
    notesSolid: readonly DomainTypes.Note[],
    currentIndexSolid: number,
  ): readonly string[] {
    return getNeighbouringItemSourcesSolid(
      notesSolid,
      currentIndexSolid,
      "slide",
    );
  },
  getNoteAnnouncementSolid = function getNoteAnnouncementSolid(
    noteSolid: DomainTypes.Note | undefined,
    currentIndexSolid: number,
    totalSolid: number,
  ): string {
    if (!noteSolid) {
      return "";
    }
    const denominationSolid = (noteSolid.denomination ?? "").trim();
    return `note ${currentIndexSolid + 1} of ${totalSolid}, ${denominationSolid || "Untitled note"}`;
  },
  getSlideshowTitleSolid = function getSlideshowTitleSolid(
    noteSolid: DomainTypes.Note | undefined,
  ): string {
    if (noteSolid) {
      return getNoteTitle(noteSolid);
    }
    return "Note slideshow";
  },
  getWalkProgressCopySolid = function getWalkProgressCopySolid(
    totalSolid: number,
  ): string {
    let textSolid = "notes";
    if (totalSolid === 1) {
      textSolid = "note";
    }
    return `Collection · walking ${totalSolid} ${textSolid}`;
  },
  slideshowPreviewModuleSolid = {
    fileNameFromPath,
    findPreviewIndex: findPreviewIndexSolid,
    getNeighbourNote: getNeighbourNoteSolid,
    getNeighbouringSlides: getNeighbouringSlidesSolid,
    getNeighbouringThumbs: getNeighbouringThumbsSolid,
    getNoteAnnouncement: getNoteAnnouncementSolid,
    getPreviewItems,
    getPreviewSequence: getPreviewSequenceSolid,
    getSlideshowTitle: getSlideshowTitleSolid,
    getWalkProgressCopy: getWalkProgressCopySolid,
    resolveNoteCollectionName: resolveNoteCollectionNameSolid,
  };

export {
  type PreviewItem,
  type PreviewSequenceItem,
} from "./slideshow-preview-items";
export default slideshowPreviewModuleSolid;
