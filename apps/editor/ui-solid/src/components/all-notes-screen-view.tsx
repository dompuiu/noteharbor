import { Show, untrack } from "solid-js";
import AllNotesTable from "./all-notes-table";
import type { JSX } from "@solidjs/web";
import MoveNotesDialog from "./move-notes-dialog";
import NoteEditForm from "./note-edit-form";
import Slideshow from "./slideshow";
import type allNotesScreenModelModule from "./all-notes-screen-model";
import allNotesScreenPartsModule from "./all-notes-screen-parts";
import allNotesSlideshowPropertiesModule from "./all-notes-slideshow-properties";
import allNotesTableInputModule from "./all-notes-table-input";

type ScreenModel = ReturnType<
  typeof allNotesScreenModelModule.useAllNotesScreenModel
>;
type ModelArgument = Readonly<{ readonly model: ScreenModel }>;

const { AllNotesLoadState, AllNotesLoadingState } = allNotesScreenPartsModule,
  { createRowsProperties } = allNotesTableInputModule,
  { createSlideshowProperties } = allNotesSlideshowPropertiesModule,
  readModel = function readModel(properties: ModelArgument): ScreenModel {
    return untrack((): ScreenModel => properties.model);
  },
  AllNotesHeading = function AllNotesHeading(
    properties: ModelArgument,
  ): JSX.Element {
    const model = readModel(properties),
      { status } = model.query;
    return (
      <div class="panel-heading panel-heading--compact">
        <div class="panel-heading-copy">
          <h1>All notes</h1>
          <Show when={!status.displayError()}>
            <p class="muted all-notes-subtitle">{status.subtitle()}</p>
          </Show>
        </div>
      </div>
    );
  },
  AllNotesTableElement = function AllNotesTableElement(
    properties: ModelArgument,
  ): JSX.Element {
    const rows = createRowsProperties(readModel(properties));
    return <AllNotesTable {...rows} />;
  },
  AllNotesLoadError = function AllNotesLoadError(
    properties: ModelArgument,
  ): JSX.Element {
    const model = readModel(properties),
      { status } = model.query,
      { handleRetry } = model.move.actions;
    return (
      <AllNotesLoadState error={status.displayError()} onRetry={handleRetry} />
    );
  },
  AllNotesLoadingOrTable = function AllNotesLoadingOrTable(
    properties: ModelArgument,
  ): JSX.Element {
    const model = readModel(properties),
      { displayError, isLoading } = model.query.status;
    return (
      <>
        <Show when={!displayError() && isLoading()}>
          <AllNotesLoadingState />
        </Show>
        <Show when={!displayError() && !isLoading()}>
          <AllNotesTableElement model={model} />
        </Show>
      </>
    );
  },
  AllNotesContent = function AllNotesContent(
    properties: ModelArgument,
  ): JSX.Element {
    const model = readModel(properties);
    return (
      <>
        <AllNotesLoadError model={model} />
        <AllNotesLoadingOrTable model={model} />
      </>
    );
  },
  AllNotesBody = function AllNotesBody(properties: ModelArgument): JSX.Element {
    const model = readModel(properties),
      { createOverlay } = model.editors,
      { slideshowData } = model.query.slideshow;
    return (
      <div
        class="screen-body"
        inert={slideshowData.slideshowOpen || createOverlay.creatingNote()}
      >
        <AllNotesHeading model={model} />
        <AllNotesContent model={model} />
      </div>
    );
  },
  CreateNoteForm = function CreateNoteForm(
    properties: ModelArgument,
  ): JSX.Element {
    const model = readModel(properties),
      { createOverlay, editorReferences } = model.editors;
    return (
      <NoteEditForm
        cancelLabel="Close"
        noteId={undefined}
        onCancel={createOverlay.handleCloseCreateNote}
        onDirtyChange={editorReferences.setEditorDirty}
        onImagePreviewChange={editorReferences.setImagePreviewOpen}
        onSaveSuccess={createOverlay.handleCreateNoteSaved}
        overlay
        selectedCollectionId={undefined}
        showCounter={false}
      />
    );
  },
  CreateNoteOverlay = function CreateNoteOverlay(
    properties: ModelArgument,
  ): JSX.Element {
    const model = readModel(properties),
      { creatingNote } = model.editors.createOverlay;
    return (
      <Show when={creatingNote()}>
        <section class="edit-note-overlay">
          <div class="edit-note-overlay-frame">
            <CreateNoteForm model={model} />
          </div>
        </section>
      </Show>
    );
  },
  EditNoteFormContent = function EditNoteFormContent(
    properties: ModelArgument,
  ): JSX.Element {
    const model = readModel(properties),
      { editHandlers, editState, editorReferences } = model.editors;
    return (
      <NoteEditForm
        cancelLabel="Close"
        noteId={editState.editingNote()?.id}
        onCancel={editState.guardEditNoteExit}
        onDirtyChange={editorReferences.setEditorDirty}
        onImagePreviewChange={editorReferences.setImagePreviewOpen}
        onSaveSuccess={editHandlers.handleEditNoteSaved}
        overlay
        selectedCollectionId={editState.editingNote()?.collectionId}
        shortcutsDisabled={editState.isConfirmOpen()}
        showCounter={false}
      />
    );
  },
  EditNoteOverlay = function EditNoteOverlay(
    properties: ModelArgument,
  ): JSX.Element {
    const model = readModel(properties),
      { editingNote } = model.editors.editState;
    return (
      <Show when={editingNote()}>
        <section class="edit-note-overlay">
          <div class="edit-note-overlay-frame">
            <EditNoteFormContent model={model} />
          </div>
        </section>
      </Show>
    );
  },
  MoveNotesOverlay = function MoveNotesOverlay(
    properties: ModelArgument,
  ): JSX.Element {
    const model = readModel(properties),
      { moveHandlers, moveState } = model.move;
    return (
      <Show when={moveState.movingNote()}>
        <MoveNotesDialog
          collections={model.query.base.collections.collections}
          currentCollectionId={moveState.movingNote()?.collectionId ?? 0}
          noteIds={moveState.movingNoteIds()}
          onClose={moveState.closeMoveNote}
          onMoved={moveHandlers.handleMoveMoved}
          onStayed={moveHandlers.handleMoveStayed}
        />
      </Show>
    );
  },
  SlideshowElement = function SlideshowElement(
    properties: ModelArgument,
  ): JSX.Element {
    const slideshow = createSlideshowProperties(readModel(properties));
    return <Slideshow {...slideshow} />;
  },
  SlideshowOverlay = function SlideshowOverlay(
    properties: ModelArgument,
  ): JSX.Element {
    const model = readModel(properties),
      { slideshowData } = model.query.slideshow;
    return (
      <Show when={slideshowData.slideshowOpen}>
        <SlideshowElement model={model} />
      </Show>
    );
  },
  AllNotesScreenView = function AllNotesScreenView(
    properties: ModelArgument,
  ): JSX.Element {
    const model = readModel(properties);
    return (
      <section class="screen-stack all-notes-screen">
        <AllNotesBody model={model} />
        <CreateNoteOverlay model={model} />
        <EditNoteOverlay model={model} />
        <MoveNotesOverlay model={model} />
        <SlideshowOverlay model={model} />
        {model.renderConfirmationDialog()}
      </section>
    );
  },
  allNotesScreenViewModule = {
    AllNotesScreenView,
  };

export default allNotesScreenViewModule;
