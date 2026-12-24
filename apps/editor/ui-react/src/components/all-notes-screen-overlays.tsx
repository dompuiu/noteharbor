import type { ComponentProps, JSX } from "react";
import NoteEditForm from "./note-edit-form";
import Slideshow from "./slideshow";
import type useAllNotesScreenActions from "./use-all-notes-screen-actions";
import type useAllNotesScreenData from "./use-all-notes-screen-data";

interface AllNotesScreenProperties {
  readonly actions: AllNotesActions;
  readonly data: AllNotesData;
}

interface EditingNoteProperties extends AllNotesScreenProperties {
  readonly editingNote: { readonly collectionId: number; readonly id: number };
}

interface EditNoteFormProperties {
  readonly cancelLabel: string;
  readonly noteId: number;
  readonly onCancel: () => void;
  readonly onDirtyChange: (isDirty: boolean) => void;
  readonly onImagePreviewChange: (isOpen: boolean) => void;
  readonly onSaveSuccess: AllNotesActions["handleEditNoteSaved"];
  readonly overlay: boolean;
  readonly selectedCollectionId: number;
  readonly showCounter: boolean;
  readonly shortcutsDisabled: boolean;
}

type AllNotesData = Readonly<ReturnType<typeof useAllNotesScreenData>>;
type AllNotesActions = Readonly<ReturnType<typeof useAllNotesScreenActions>>;
type SlideshowProperties = ComponentProps<typeof Slideshow>;
type SlideshowDisplayProperties = Pick<
  SlideshowProperties,
  | "collectionName"
  | "currentIndex"
  | "filterConditions"
  | "keyboardDisabled"
  | "notes"
  | "perNoteCollection"
  | "previewKind"
>;
type SlideshowNavigationProperties = Pick<
  SlideshowProperties,
  "onChangeIndex" | "onClose" | "onEdit" | "onJump"
>;
type SlideshowPreviewProperties = Pick<
  SlideshowProperties,
  | "onClosePreview"
  | "onJumpPreview"
  | "onMovePreview"
  | "onOpenPreview"
  | "onPreviewEnd"
  | "onPreviewStart"
>;

const NoteEditOverlay = function NoteEditOverlay({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element {
    return (
      <section className="edit-note-overlay">
        <div className="edit-note-overlay-frame">{children}</div>
      </section>
    );
  },
  CreateNoteForm = function CreateNoteForm({
    actions,
    data,
  }: AllNotesScreenProperties): JSX.Element {
    return (
      <NoteEditOverlay>
        <NoteEditForm
          cancelLabel="Close"
          noteId={undefined}
          onCancel={actions.handleCloseCreateNote}
          onImagePreviewChange={data.setImagePreviewOpen}
          onSaveSuccess={actions.handleCreateNoteSaved}
          overlay
          selectedCollectionId={undefined}
          showCounter={false}
        />
      </NoteEditOverlay>
    );
  },
  AllNotesCreateOverlay = function AllNotesCreateOverlay(
    properties: AllNotesScreenProperties,
  ): JSX.Element | undefined {
    if (!properties.data.creatingNote) {
      return undefined;
    }
    return <CreateNoteForm {...properties} />;
  },
  editNoteFormProperties = function editNoteFormProperties(
    actions: AllNotesActions,
    data: AllNotesData,
    editingNote: { readonly collectionId: number; readonly id: number },
  ): EditNoteFormProperties {
    return {
      cancelLabel: "Close",
      noteId: editingNote.id,
      onCancel: (): void => {
        actions.guardEditNoteExit(actions.handleCloseEditNote);
      },
      onDirtyChange: data.handleEditorDirtyChange,
      onImagePreviewChange: data.setImagePreviewOpen,
      onSaveSuccess: actions.handleEditNoteSaved,
      overlay: true,
      selectedCollectionId: editingNote.collectionId,
      shortcutsDisabled: data.confirmOpen,
      showCounter: false,
    };
  },
  EditNoteForm = function EditNoteForm({
    actions,
    data,
    editingNote,
  }: EditingNoteProperties): JSX.Element {
    return (
      <NoteEditOverlay>
        <NoteEditForm {...editNoteFormProperties(actions, data, editingNote)} />
      </NoteEditOverlay>
    );
  },
  AllNotesEditOverlay = function AllNotesEditOverlay(
    properties: AllNotesScreenProperties,
  ): JSX.Element | undefined {
    if (!properties.data.editingNote) {
      return undefined;
    }
    return (
      <EditNoteForm
        actions={properties.actions}
        data={properties.data}
        editingNote={properties.data.editingNote}
      />
    );
  },
  buildSlideshowDisplayProperties = function buildSlideshowDisplayProperties(
    data: AllNotesData,
  ): SlideshowDisplayProperties {
    return {
      collectionName: "All notes",
      currentIndex: data.slideshowIndex,
      filterConditions: data.conditions,
      keyboardDisabled: Boolean(data.editingNote) || data.confirmOpen,
      notes: data.slideshowNotes,
      perNoteCollection: true,
      previewKind: data.previewKind,
    };
  },
  buildSlideshowNavigationProperties =
    function buildSlideshowNavigationProperties(
      data: AllNotesData,
      actions: AllNotesActions,
    ): SlideshowNavigationProperties {
      const { route } = data;
      return {
        onChangeIndex: (updater): void => {
          route.handleChangeSlideshowIndex(updater, data.visibleNotes);
        },
        onClose: route.handleCloseSlideshow,
        onEdit: actions.handleEditNote,
        onJump: (position): void => {
          route.handleChangeSlideshowIndex(position - 1, data.visibleNotes);
        },
      };
    },
  buildSlideshowPreviewProperties = function buildSlideshowPreviewProperties(
    data: AllNotesData,
  ): SlideshowPreviewProperties {
    const { route } = data;
    return {
      onClosePreview: route.handleClosePreview,
      onJumpPreview: (position): void => {
        route.jumpToPreview(position, data.visibleNotes);
      },
      onMovePreview: (offset): void => {
        route.movePreview(offset, data.visibleNotes);
      },
      onOpenPreview: route.handleOpenPreview,
      onPreviewEnd: (): boolean => route.jumpPreview("end", data.visibleNotes),
      onPreviewStart: (): boolean =>
        route.jumpPreview("start", data.visibleNotes),
    };
  },
  AllNotesSlideshow = function AllNotesSlideshow({
    actions,
    data,
  }: AllNotesScreenProperties): JSX.Element | undefined {
    if (!data.slideshowOpen) {
      return undefined;
    }
    const slideshowProperties = {
      ...buildSlideshowDisplayProperties(data),
      ...buildSlideshowNavigationProperties(data, actions),
      ...buildSlideshowPreviewProperties(data),
    };
    return <Slideshow {...slideshowProperties} />;
  },
  AllNotesOverlays = function AllNotesOverlays({
    actions,
    data,
  }: AllNotesScreenProperties): JSX.Element {
    return (
      <>
        <AllNotesCreateOverlay actions={actions} data={data} />
        <AllNotesEditOverlay actions={actions} data={data} />
        <AllNotesSlideshow actions={actions} data={data} />
        {data.confirmDialog}
      </>
    );
  };

export default AllNotesOverlays;
