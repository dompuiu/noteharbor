import showcaseScreenModule, { type EditingNote } from "./showcase-screen";
import type DomainTypes from "../types/domain";
import domTypeGuards from "./dom-guards";
import showcaseGridFocusModule from "./showcase-grid-focus";
import showcaseTreeModule from "./showcase-tree";

const {
    SHOWCASE_CARD_SELECTOR,
    findNodeById,
    focusShowcaseControl,
    showcaseCardSelector,
  } = showcaseScreenModule,
  { isShowcaseGridNodeRevealed } = showcaseGridFocusModule,
  { findNodeIdForNote } = showcaseTreeModule,
  resolveEditingNote = function resolveEditingNote(
    editingNoteId: number | undefined,
    nodes: readonly DomainTypes.ShowcaseNode[],
  ): EditingNote | undefined {
    if (editingNoteId === undefined) {
      return undefined;
    }
    const nodeId = findNodeIdForNote(nodes, editingNoteId);
    if (nodeId === undefined) {
      return undefined;
    }
    {
      const note = findNodeById(nodes, nodeId)?.note;
      if (!note) {
        return undefined;
      }
      return { collectionId: note.collection_id, id: editingNoteId, nodeId };
    }
  },
  isShowcaseCardRevealed = function isShowcaseCardRevealed(
    section: LockedHTMLElement,
    nodeId: number,
    cardSelector: string,
  ): boolean {
    return isShowcaseGridNodeRevealed(
      domTypeGuards.requireElement(section),
      nodeId,
      cardSelector,
    );
  },
  restoreShowcaseCardFocus = function restoreShowcaseCardFocus(
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
    nodeId: number,
  ): void {
    const cardSelector = showcaseCardSelector(nodeId),
      section = sectionReference.current;
    if (section?.querySelector(cardSelector)) {
      focusShowcaseControl(sectionReference, cardSelector);
      return;
    }
    if (section && isShowcaseCardRevealed(section, nodeId, cardSelector)) {
      return;
    }
    focusShowcaseControl(sectionReference, SHOWCASE_CARD_SELECTOR);
  },
  refreshShowcaseRail = async function refreshShowcaseRail(
    refreshShowcases?: () => Promise<void>,
  ): Promise<void> {
    const refresh = refreshShowcases?.();

    if (!refresh) {
      return;
    }

    try {
      await refresh;
    } catch {
      // A failed showcase rail refresh must not hide the saved tree.
    }
  },
  showcaseNoteEditorHelpersModule = {
    refreshShowcaseRail,
    resolveEditingNote,
    restoreShowcaseCardFocus,
  };

export default showcaseNoteEditorHelpersModule;
