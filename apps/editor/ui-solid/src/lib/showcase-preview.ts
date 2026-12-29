/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function -- The showcase-preview module keeps the ported React structure and co-located handlers. */
// Showcase-wide image preview helpers (view mode only): a flattened slideshow
// Over every visible note in depth-first order, skipping empty containers and notes without images.
import type DomainTypes from "../types/domain";
import showcaseImagesModule from "./showcase-images";
import showcaseNoteLabelsModule from "./showcase-note-labels";
import showcaseTreeIndexModule from "./showcase-tree-index";
import textValue from "./text";

interface ShowcasePreviewNote {
  readonly nodeId: number;
  readonly note: DomainTypes.Note;
}
interface PreviewNoteInfo {
  readonly nodeId: number;
  readonly note: DomainTypes.Note;
  readonly noteLabel: string;
}
interface ShowcasePreviewSearchOptions {
  readonly node?: unknown;
  readonly previewKind?: string;
  readonly previewNodeId?: number;
}
interface MutableSearchParameters {
  readonly set: (name: string, valueSolid: string) => void;
}
interface SearchParametersStringifier {
  readonly toString: () => string;
}
interface ShowcasePreviewItem {
  readonly alt: string;
  readonly kind: "front" | "back";
  readonly label: string;
  readonly nodeId: number;
  readonly note: DomainTypes.Note;
  readonly noteId: number;
  readonly noteLabel: string;
  readonly src: string;
  readonly thumb: string;
}
// Depth-first visible notes. Returns [{ nodeId, note }] in display order.
const { pickNoteImage: pickNoteImageSolid } = showcaseImagesModule,
  { showcaseNoteDisplayParts: showcaseNoteDisplayPartsSolid } =
    showcaseNoteLabelsModule,
  collectShowcasePreviewNotesSolid = function collectShowcasePreviewNotesSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): readonly ShowcasePreviewNote[] {
    const outSolid: ShowcasePreviewNote[] = [],
      visitSolid = (
        listSolid: readonly DomainTypes.ShowcaseNode[] | undefined,
      ): void => {
        if (!listSolid) {
          return;
        }
        for (const nodeSolid of listSolid) {
          if (nodeSolid.node_type === "note" && nodeSolid.note) {
            outSolid.push({ nodeId: nodeSolid.id, note: nodeSolid.note });
          } else if (nodeSolid.node_type !== "note") {
            visitSolid(nodeSolid.children);
          }
        }
      };
    visitSolid(nodesSolid);
    return outSolid;
  },
  fullSourceSolid = function fullSourceSolid(
    noteSolid: DomainTypes.Note,
    typeSolid: string,
  ): string {
    return (
      pickNoteImageSolid(noteSolid, typeSolid, "full") ||
      pickNoteImageSolid(noteSolid, typeSolid, "thumbnail")
    );
  },
  thumbSourceSolid = function thumbSourceSolid(
    noteSolid: DomainTypes.Note,
    typeSolid: string,
  ): string {
    return (
      pickNoteImageSolid(noteSolid, typeSolid, "thumbnail") ||
      pickNoteImageSolid(noteSolid, typeSolid, "full")
    );
  },
  // The note's identity for the popover heading; the side lives in the toggle.
  showcasePreviewLabelSolid = function showcasePreviewLabelSolid(
    noteSolid: DomainTypes.Note | undefined,
  ): string {
    const partsSolid = showcaseNoteDisplayPartsSolid(noteSolid);
    if (partsSolid.length > 0) {
      return partsSolid.join(", ");
    }
    return "Untitled note";
  },
  previewSideLabelSolid = function previewSideLabelSolid(
    kindSolid: "front" | "back",
  ): string {
    if (kindSolid === "front") {
      return "Front";
    }
    return "Back";
  },
  makePreviewItemSolid = function makePreviewItemSolid(
    noteInfoSolid: PreviewNoteInfo,
    kindSolid: "front" | "back",
    sourcesSolid: { readonly src: string; readonly thumb: string },
  ): ShowcasePreviewItem {
    const labelSolid = previewSideLabelSolid(kindSolid);
    return {
      alt: `${noteInfoSolid.noteLabel}, ${labelSolid}`,
      kind: kindSolid,
      label: labelSolid,
      nodeId: noteInfoSolid.nodeId,
      note: noteInfoSolid.note,
      noteId: noteInfoSolid.note.id,
      noteLabel: noteInfoSolid.noteLabel,
      src: sourcesSolid.src,
      thumb: sourcesSolid.thumb,
    };
  },
  previewItemsForSideSolid = function previewItemsForSideSolid(
    noteInfoSolid: PreviewNoteInfo,
    kindSolid: "front" | "back",
    sourceSolid: string,
  ): readonly ShowcasePreviewItem[] {
    if (!sourceSolid) {
      return [];
    }
    return [
      makePreviewItemSolid(noteInfoSolid, kindSolid, {
        src: sourceSolid,
        thumb: thumbSourceSolid(noteInfoSolid.note, kindSolid),
      }),
    ];
  },
  previewItemsForNoteSolid = function previewItemsForNoteSolid(
    nodeIdSolid: number,
    noteSolid: DomainTypes.Note,
  ): readonly ShowcasePreviewItem[] {
    const noteInfoSolid: PreviewNoteInfo = {
      nodeId: nodeIdSolid,
      note: noteSolid,
      noteLabel: showcasePreviewLabelSolid(noteSolid),
    };
    return [
      ...previewItemsForSideSolid(
        noteInfoSolid,
        "front",
        fullSourceSolid(noteSolid, "front"),
      ),
      ...previewItemsForSideSolid(
        noteInfoSolid,
        "back",
        fullSourceSolid(noteSolid, "back"),
      ),
    ];
  },
  // Flattened front/back items over the whole showcase; missing sides are skipped.
  getShowcasePreviewItemsSolid = function getShowcasePreviewItemsSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[] | undefined,
  ): readonly ShowcasePreviewItem[] {
    const itemsSolid: ShowcasePreviewItem[] = [];
    for (const {
      nodeId: nodeIdSolid,
      note: noteSolid,
    } of collectShowcasePreviewNotesSolid(nodesSolid)) {
      itemsSolid.push(...previewItemsForNoteSolid(nodeIdSolid, noteSolid));
    }
    return itemsSolid;
  },
  // The tray's sibling filmstrip: the same queue over a plain note list.
  getSiblingPreviewItemsSolid = function getSiblingPreviewItemsSolid(
    notesSolid: readonly DomainTypes.Note[] | undefined,
  ): readonly ShowcasePreviewItem[] {
    const itemsSolid: ShowcasePreviewItem[] = [],
      availableNotesSolid = notesSolid ?? [];
    for (const noteSolid of availableNotesSolid) {
      itemsSolid.push(...previewItemsForNoteSolid(noteSolid.id, noteSolid));
    }
    return itemsSolid;
  },
  // Index of the requested card face, falling back to the node's first item.
  findShowcasePreviewIndexSolid = function findShowcasePreviewIndexSolid(
    itemsSolid: readonly ShowcasePreviewItem[],
    nodeIdSolid: number,
    kindSolid: string,
  ): number {
    const exactSolid = itemsSolid.findIndex(
      (itemSolid) =>
        itemSolid.nodeId === nodeIdSolid && itemSolid.kind === kindSolid,
    );
    if (exactSolid !== -1) {
      return exactSolid;
    }
    return itemsSolid.findIndex(
      (itemSolid) => itemSolid.nodeId === nodeIdSolid,
    );
  },
  parsePreviewNodeIdSolid = function parsePreviewNodeIdSolid(
    rawIdSolid: string,
  ): number | undefined {
    const nodeIdSolid = Number(rawIdSolid);
    if (!Number.isInteger(nodeIdSolid)) {
      return undefined;
    }
    return nodeIdSolid;
  },
  previewParameterForNodeSolid = function previewParameterForNodeSolid(
    kindSolid: "front" | "back",
    rawIdSolid: string,
  ): { kind: "front" | "back"; nodeId: number } | undefined {
    const nodeIdSolid = parsePreviewNodeIdSolid(rawIdSolid);
    if (nodeIdSolid === undefined) {
      return undefined;
    }
    return { kind: kindSolid, nodeId: nodeIdSolid };
  },
  parseShowcasePreviewParameterSolid =
    function parseShowcasePreviewParameterSolid(
      valueSolid?: unknown,
    ): { kind: "front" | "back"; nodeId: number } | undefined {
      if (typeof valueSolid !== "string" || !valueSolid.trim()) {
        return undefined;
      }
      const [rawIdSolid, rawKindSolid] = valueSolid.split(":", 2);
      if (rawKindSolid !== "front" && rawKindSolid !== "back") {
        return undefined;
      }
      return previewParameterForNodeSolid(rawKindSolid, rawIdSolid);
    },
  formatShowcasePreviewParameterSolid =
    function formatShowcasePreviewParameterSolid(
      nodeIdSolid: number,
      kindSolid: string,
    ): string {
      return `${nodeIdSolid}:${kindSolid}`;
    },
  // Search string preserving the drill `node` alongside `preview`.
  applyNodeSearchParameterSolid = function applyNodeSearchParameterSolid(
    parametersSolid: MutableSearchParameters,
    nodeSolid: unknown,
  ): void {
    if (nodeSolid === null || nodeSolid === undefined) {
      return;
    }
    const trimmedSolid = textValue(nodeSolid).trim();
    if (trimmedSolid) {
      parametersSolid.set("node", trimmedSolid);
    }
  },
  applyPreviewSearchParameterSolid = function applyPreviewSearchParameterSolid(
    parametersSolid: MutableSearchParameters,
    previewNodeIdSolid: number | undefined,
    previewKindSolid: string | undefined,
  ): void {
    if (previewNodeIdSolid !== undefined && previewKindSolid !== undefined) {
      parametersSolid.set(
        "preview",
        formatShowcasePreviewParameterSolid(
          previewNodeIdSolid,
          previewKindSolid,
        ),
      );
    }
  },
  querySearchSuffixSolid = function querySearchSuffixSolid(
    parametersSolid: SearchParametersStringifier,
  ): string {
    const textSolid = parametersSolid.toString();
    if (textSolid) {
      return `?${textSolid}`;
    }
    return "";
  },
  buildShowcasePreviewSearchSolid = function buildShowcasePreviewSearchSolid(
    optionsSolid: ShowcasePreviewSearchOptions,
  ): string {
    const parametersSolid = new URLSearchParams();
    applyNodeSearchParameterSolid(parametersSolid, optionsSolid.node);
    applyPreviewSearchParameterSolid(
      parametersSolid,
      optionsSolid.previewNodeId,
      optionsSolid.previewKind,
    );
    return querySearchSuffixSolid(parametersSolid);
  },
  // The drilled level containing the preview node: its deepest grouping ancestor.
  {
    buildShowcaseTreeIndex: buildShowcaseTreeIndexSolid,
    findNodeByIdFromIndex: findNodeByIdFromIndexSolid,
    findNodeIdPathFromIndex: findNodeIdPathFromIndexSolid,
  } = showcaseTreeIndexModule,
  findGroupingAncestorSolid = function findGroupingAncestorSolid(
    indexSolid: Readonly<ReturnType<typeof buildShowcaseTreeIndexSolid>>,
    ancestorsSolid: readonly number[],
  ): number | undefined {
    for (
      let positionSolid = ancestorsSolid.length - 1;
      positionSolid >= 0;
      positionSolid -= 1
    ) {
      const ancestorSolid = findNodeByIdFromIndexSolid(
        indexSolid,
        ancestorsSolid[positionSolid],
      );
      if (ancestorSolid?.node_type === "grouping") {
        return ancestorSolid.id;
      }
    }
    return undefined;
  },
  getShowcasePreviewContainingLevelIdSolid =
    function getShowcasePreviewContainingLevelIdSolid(
      nodesSolid: readonly DomainTypes.ShowcaseNode[],
      previewNodeIdSolid: number,
    ): number | undefined {
      const indexSolid = buildShowcaseTreeIndexSolid(nodesSolid),
        pathSolid = findNodeIdPathFromIndexSolid(
          indexSolid,
          previewNodeIdSolid,
        );
      if (pathSolid.length === 0) {
        return undefined;
      }
      return findGroupingAncestorSolid(indexSolid, pathSolid.slice(0, -1));
    },
  showcasePreviewModuleSolid = {
    buildShowcasePreviewSearch: buildShowcasePreviewSearchSolid,
    collectShowcasePreviewNotes: collectShowcasePreviewNotesSolid,
    findShowcasePreviewIndex: findShowcasePreviewIndexSolid,
    getShowcasePreviewContainingLevelId:
      getShowcasePreviewContainingLevelIdSolid,
    getShowcasePreviewItems: getShowcasePreviewItemsSolid,
    getSiblingPreviewItems: getSiblingPreviewItemsSolid,
    parseShowcasePreviewParam: parseShowcasePreviewParameterSolid,
    showcasePreviewLabel: showcasePreviewLabelSolid,
  };
export default showcasePreviewModuleSolid;
