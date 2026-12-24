import type { ComponentProps, JSX } from "react";
import BulkOwnershipPanel from "./bulk-ownership-panel";
import BulkTagPanel from "./bulk-tag-panel";
import MoveNotesDialog from "./move-notes-dialog";
import type NotesTableBodyModels from "./notes-table-body-models";
import type UiTypes from "../types/ui";
import toastModule from "./toast";

interface NotesTableBodyOverlaysProperties {
  readonly actionError: string;
  readonly collectionsError: string;
  readonly localToastRef: LockedReferenceObject<UiTypes.ToastHandle | null>;
  readonly move: NotesTableBodyModels["move"] | undefined;
  readonly panels: NotesTableBodyModels["panels"];
  readonly showLocalToastHost: boolean;
}

interface PanelsProperties {
  readonly panels: NotesTableBodyModels["panels"];
}

interface ErrorNoticeProperties {
  readonly text: string;
}

const { ToastHost } = toastModule,
  ErrorNotice = function ErrorNotice(
    properties: ErrorNoticeProperties,
  ): JSX.Element | undefined {
    if (properties.text.length === 0) {
      return undefined;
    }
    return (
      <p className="error-text" role="alert">
        {properties.text}
      </p>
    );
  },
  MoveOverlay = function MoveOverlay(
    properties: NotesTableBodyOverlaysProperties,
  ): JSX.Element | undefined {
    const { move } = properties,
      targetCollectionId = move?.currentCollectionId;
    if (move === undefined || targetCollectionId === undefined) {
      return undefined;
    }
    return (
      <MoveNotesDialog
        collections={move.collections}
        currentCollectionId={targetCollectionId}
        noteIds={move.noteIds}
        onClose={move.onClose}
        onMoved={move.onMoved}
        onStayed={move.onStayed}
      />
    );
  },
  createOwnershipApplyHandler = function createOwnershipApplyHandler(
    panels: NotesTableBodyModels["panels"],
  ): (isOwned: boolean) => void {
    return function handleOwnershipApply(isOwned): void {
      void panels.onApplyOwnership(isOwned);
    };
  },
  OwnershipPanel = function OwnershipPanel(
    properties: PanelsProperties,
  ): JSX.Element | undefined {
    const { panels } = properties;
    if (!panels.ownershipOpen || panels.selectedNotes.length === 0) {
      return undefined;
    }
    return (
      <BulkOwnershipPanel
        anchorRef={panels.bulkBarRef}
        error={panels.ownershipError}
        notes={panels.selectedNotes}
        onApply={createOwnershipApplyHandler(panels)}
        onClose={panels.onCloseOwnership}
        saving={panels.ownershipSaving}
      />
    );
  },
  createApplyTagsHandler = function createApplyTagsHandler(
    panels: NotesTableBodyModels["panels"],
  ): ComponentProps<typeof BulkTagPanel>["onApply"] {
    return function handleApplyTags(change): void {
      void panels.onApplyTags(change);
    };
  },
  createClearAllTagsHandler = function createClearAllTagsHandler(
    panels: NotesTableBodyModels["panels"],
  ): ComponentProps<typeof BulkTagPanel>["onClearAll"] {
    return function handleClearAllTags(tagNames): void {
      void panels.onClearAllTags(tagNames);
    };
  },
  buildTagsPanelProperties = function buildTagsPanelProperties(
    panels: NotesTableBodyModels["panels"],
  ): ComponentProps<typeof BulkTagPanel> {
    return {
      anchorRef: panels.bulkBarRef,
      error: panels.tagsError,
      notes: panels.selectedNotes,
      onApply: createApplyTagsHandler(panels),
      onClearAll: createClearAllTagsHandler(panels),
      onClose: panels.onCloseTags,
      saving: panels.tagsSaving,
      vocabulary: panels.tagVocabulary,
      vocabularyError: panels.tagVocabularyError,
      vocabularyLoading: panels.tagVocabularyLoading,
    };
  },
  TagsPanel = function TagsPanel(
    properties: PanelsProperties,
  ): JSX.Element | undefined {
    const { panels } = properties;
    if (!panels.tagsOpen || panels.selectedNotes.length === 0) {
      return undefined;
    }
    return <BulkTagPanel {...buildTagsPanelProperties(panels)} />;
  },
  NotesTableBodyOverlays = function NotesTableBodyOverlays(
    properties: NotesTableBodyOverlaysProperties,
  ): JSX.Element {
    return (
      <>
        <ErrorNotice text={properties.collectionsError} />
        <ErrorNotice text={properties.actionError} />
        {properties.showLocalToastHost && (
          <ToastHost toastRef={properties.localToastRef} />
        )}
        <MoveOverlay {...properties} />
        <OwnershipPanel panels={properties.panels} />
        <TagsPanel panels={properties.panels} />
      </>
    );
  };

export default NotesTableBodyOverlays;
