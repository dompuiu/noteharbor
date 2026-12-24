import type { Dispatch, SetStateAction } from "react";

interface BulkPanelState {
  readonly bulkOwnershipButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly bulkTagsButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly ownershipOpen: boolean;
  readonly setOwnershipError: Dispatch<SetStateAction<string>>;
  readonly setOwnershipOpen: Dispatch<SetStateAction<boolean>>;
  readonly setTagVocabulary: Dispatch<SetStateAction<readonly string[]>>;
  readonly setTagVocabularyError: Dispatch<SetStateAction<string>>;
  readonly setTagVocabularyLoading: Dispatch<SetStateAction<boolean>>;
  readonly setTagsError: Dispatch<SetStateAction<string>>;
  readonly setTagsOpen: Dispatch<SetStateAction<boolean>>;
  readonly tagsOpen: boolean;
}

interface BulkPanelContext {
  readonly state: BulkPanelState;
}

interface BulkPanelHandlers {
  readonly closeOwnershipPanel: () => void;
  readonly closeTagsPanel: () => void;
  readonly openOwnershipPanel: () => void;
  readonly openTagsPanel: () => void;
  readonly toggleOwnershipPanel: () => void;
  readonly toggleTagsPanel: () => void;
}

const openTagsPanel = function openTagsPanel(context: BulkPanelContext): void {
    context.state.setTagVocabulary([]);
    context.state.setTagVocabularyError("");
    context.state.setTagsError("");
    // One anchored panel at a time: the bar can carry two now, and stacking
    // Them would hide the table they both describe.
    context.state.setOwnershipOpen(false);
    context.state.setOwnershipError("");
    context.state.setTagsOpen(true);
  },
  closeTagsPanel = function closeTagsPanel(context: BulkPanelContext): void {
    context.state.setTagsOpen(false);
    context.state.setTagsError("");
    context.state.setTagVocabularyLoading(false);
    requestAnimationFrame(() => {
      context.state.bulkTagsButtonRef.current?.focus();
    });
  },
  createOpenTagsPanel = function createOpenTagsPanel(
    context: BulkPanelContext,
  ): () => void {
    return function openPanel(): void {
      openTagsPanel(context);
    };
  },
  createCloseTagsPanel = function createCloseTagsPanel(
    context: BulkPanelContext,
  ): () => void {
    return function closePanel(): void {
      closeTagsPanel(context);
    };
  },
  createToggleTagsPanel = function createToggleTagsPanel(
    context: BulkPanelContext,
  ): () => void {
    return function toggleTagsPanel(): void {
      if (context.state.tagsOpen) {
        closeTagsPanel(context);
        return;
      }
      openTagsPanel(context);
    };
  },
  openOwnershipPanel = function openOwnershipPanel(
    context: BulkPanelContext,
  ): void {
    context.state.setOwnershipError("");
    context.state.setTagsOpen(false);
    context.state.setTagsError("");
    context.state.setOwnershipOpen(true);
  },
  closeOwnershipPanel = function closeOwnershipPanel(
    context: BulkPanelContext,
  ): void {
    context.state.setOwnershipOpen(false);
    context.state.setOwnershipError("");
    requestAnimationFrame(() => {
      context.state.bulkOwnershipButtonRef.current?.focus();
    });
  },
  createOpenOwnershipPanel = function createOpenOwnershipPanel(
    context: BulkPanelContext,
  ): () => void {
    return function openPanel(): void {
      openOwnershipPanel(context);
    };
  },
  createCloseOwnershipPanel = function createCloseOwnershipPanel(
    context: BulkPanelContext,
  ): () => void {
    return function closePanel(): void {
      closeOwnershipPanel(context);
    };
  },
  createToggleOwnershipPanel = function createToggleOwnershipPanel(
    context: BulkPanelContext,
  ): () => void {
    return function toggleOwnershipPanel(): void {
      if (context.state.ownershipOpen) {
        closeOwnershipPanel(context);
        return;
      }
      openOwnershipPanel(context);
    };
  },
  createPanelHandlers = function createPanelHandlers(
    context: BulkPanelContext,
  ): BulkPanelHandlers {
    return {
      closeOwnershipPanel: createCloseOwnershipPanel(context),
      closeTagsPanel: createCloseTagsPanel(context),
      openOwnershipPanel: createOpenOwnershipPanel(context),
      openTagsPanel: createOpenTagsPanel(context),
      toggleOwnershipPanel: createToggleOwnershipPanel(context),
      toggleTagsPanel: createToggleTagsPanel(context),
    };
  },
  bulkNoteEditingPanelsModule = {
    createPanelHandlers,
  };

export default bulkNoteEditingPanelsModule;
