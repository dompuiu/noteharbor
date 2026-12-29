/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- The use-showcase-note-editor-helpers module keeps the ported React structure and co-located handlers. */
import showcaseScreenModule, { type EditingNote } from "./showcase-screen";
import type DomainTypes from "../types/domain";
import domTypeGuards from "./dom-guards";
import showcaseGridFocusModule from "./showcase-grid-focus";
import showcaseTreeModule from "./showcase-tree";

const {
    SHOWCASE_CARD_SELECTOR: SHOWCASE_CARD_SELECTORSolid,
    findNodeById: findNodeByIdSolid,
    focusShowcaseControl: focusShowcaseControlSolid,
    showcaseCardSelector: showcaseCardSelectorSolid,
  } = showcaseScreenModule,
  { isShowcaseGridNodeRevealed: isShowcaseGridNodeRevealedSolid } =
    showcaseGridFocusModule,
  { findNodeIdForNote: findNodeIdForNoteSolid } = showcaseTreeModule,
  resolveEditingNoteSolid = function resolveEditingNoteSolid(
    editingNoteIdSolid: number | undefined,
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
  ): EditingNote | undefined {
    if (editingNoteIdSolid === undefined) {
      return undefined;
    }
    const nodeIdSolid = findNodeIdForNoteSolid(nodesSolid, editingNoteIdSolid);
    if (nodeIdSolid === undefined) {
      return undefined;
    }
    {
      const noteSolid = findNodeByIdSolid(nodesSolid, nodeIdSolid)?.note;
      if (!noteSolid) {
        return undefined;
      }
      return {
        collectionId: noteSolid.collection_id,
        id: editingNoteIdSolid,
        nodeId: nodeIdSolid,
      };
    }
  },
  isShowcaseCardRevealedSolid = function isShowcaseCardRevealedSolid(
    sectionSolid: LockedHTMLElement,
    nodeIdSolid: number,
    cardSelectorSolid: string,
  ): boolean {
    return isShowcaseGridNodeRevealedSolid(
      domTypeGuards.requireElement(sectionSolid),
      nodeIdSolid,
      cardSelectorSolid,
    );
  },
  restoreShowcaseCardFocusSolid = function restoreShowcaseCardFocusSolid(
    sectionReferenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
    nodeIdSolid: number,
  ): void {
    const cardSelectorSolid = showcaseCardSelectorSolid(nodeIdSolid),
      sectionSolid = sectionReferenceSolid.current;
    if (sectionSolid?.querySelector(cardSelectorSolid)) {
      focusShowcaseControlSolid(sectionReferenceSolid, cardSelectorSolid);
      return;
    }
    if (
      sectionSolid &&
      isShowcaseCardRevealedSolid(sectionSolid, nodeIdSolid, cardSelectorSolid)
    ) {
      return;
    }
    focusShowcaseControlSolid(
      sectionReferenceSolid,
      SHOWCASE_CARD_SELECTORSolid,
    );
  },
  refreshShowcaseRailSolid = async function refreshShowcaseRailSolid(
    refreshShowcasesSolid?: () => Promise<void>,
  ): Promise<void> {
    const refreshSolid = refreshShowcasesSolid?.();

    if (!refreshSolid) {
      return;
    }

    try {
      await refreshSolid;
    } catch {
      // A failed showcase rail refresh must not hide the saved tree.
    }
  },
  showcaseNoteEditorHelpersModuleSolid = {
    refreshShowcaseRail: refreshShowcaseRailSolid,
    resolveEditingNote: resolveEditingNoteSolid,
    restoreShowcaseCardFocus: restoreShowcaseCardFocusSolid,
  };

export default showcaseNoteEditorHelpersModuleSolid;
