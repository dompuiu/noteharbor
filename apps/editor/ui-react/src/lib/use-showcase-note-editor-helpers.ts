import showcaseScreenModule, { type EditingNote } from "./showcase-screen";
import type DomainTypes from "../types/domain";
import showcaseTreeModule from "./showcase-tree";

const {
    SHOWCASE_CARD_SELECTOR,
    findNodeById,
    focusShowcaseControl,
    showcaseCardSelector,
  } = showcaseScreenModule,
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

      if (note) {
        return {
          collectionId: note.collection_id,
          id: editingNoteId,
          nodeId,
        };
      }
      return undefined;
    }
  },
  restoreShowcaseCardFocus = function restoreShowcaseCardFocus(
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
    nodeId: number,
  ): void {
    const cardSelector = showcaseCardSelector(nodeId);
    let selector = SHOWCASE_CARD_SELECTOR;
    if (sectionReference.current?.querySelector(cardSelector)) {
      selector = cardSelector;
    }
    focusShowcaseControl(sectionReference, selector);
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
