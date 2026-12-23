import tableRouteModule, {
  type TableRoute,
  type TableRouteInput,
} from "./table-route";
import type DomainTypes from "../types/domain";
import editorControllerHelpers from "./use-note-editor-controller-helpers";

interface EditorNavigationContext {
  readonly confirmOpenRef: LockedReferenceObject<boolean>;
  readonly currentRoute: TableRoute;
  readonly editingNoteId: number | undefined;
  readonly editorCloseFocusRef: LockedReferenceObject<
    { readonly noteId: number | undefined } | undefined
  >;
  readonly editorDirtyReference: LockedReferenceObject<boolean>;
  readonly editorImagePreviewOpenReference: LockedReferenceObject<boolean>;
  readonly editorList: readonly DomainTypes.Note[];
  readonly editorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly isNewCollection: boolean;
  readonly lastRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly navigateToTableRoute: (
    route: TableRouteInput,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly requestConfirmation: (options: {
    readonly body: string;
    readonly cancelLabel?: string;
    readonly children?: LockedReactNode;
    readonly confirmLabel?: string;
    readonly title: string;
  }) => Promise<boolean>;
  readonly setActionError: (message: string) => void;
  readonly slideshowRoute: (
    noteId: number | undefined,
    overrides?: Readonly<Partial<TableRoute>>,
  ) => TableRouteInput;
  readonly slideshowRouteActive: boolean;
}

interface EditorNavigationHandlers {
  readonly closeEditor: () => void;
  readonly guardEditorExit: (action: () => void) => void;
  readonly handleEditorDirtyChange: (isDirty: boolean) => void;
  readonly handleEditorImagePreviewChange: (isOpen: boolean) => void;
  readonly jumpEditorToPosition: (position: number) => void;
  readonly navigateToAdjacentEdit: (nextNoteId?: number) => void;
  readonly openCreateNote: () => void;
  readonly openCreateNoteAfter: (referenceNoteId: number) => void;
  readonly openCreateNoteBefore: (referenceNoteId: number) => void;
  readonly openCreateNoteOverSlideshow: (referenceNoteId: number) => void;
  readonly openEditor: (noteId: number) => void;
  readonly resetEditorOverlayScroll: () => void;
}

const { emptyTableRoute, isCreateRoute } = tableRouteModule,
  { discardPromptText } = editorControllerHelpers,
  useEditorNavigation = function useEditorNavigation(
    context: EditorNavigationContext,
  ): EditorNavigationHandlers {
    const {
        confirmOpenRef,
        currentRoute,
        editingNoteId,
        editorCloseFocusRef,
        editorDirtyReference,
        editorImagePreviewOpenReference,
        editorList,
        editorOverlayRef,
        isNewCollection,
        lastRowFocusNoteIdRef,
        navigateToTableRoute,
        orderedNotes,
        requestConfirmation,
        setActionError,
        slideshowRoute,
        slideshowRouteActive,
      } = context,
      handleEditorDirtyChange = function handleEditorDirtyChange(
        isDirty: boolean,
      ): void {
        Reflect.set(editorDirtyReference, "current", isDirty);
      },
      handleEditorImagePreviewChange = function handleEditorImagePreviewChange(
        isOpen: boolean,
      ): void {
        Reflect.set(editorImagePreviewOpenReference, "current", isOpen);
      },
      openEditor = function openEditor(noteId: number): void {
        setActionError("");

        if (slideshowRouteActive) {
          navigateToTableRoute(
            slideshowRoute(noteId, {
              overlayEdit: true,
              previewKind: currentRoute.previewKind,
            }),
          );
          return;
        }

        navigateToTableRoute({ kind: "edit", noteId });
      },
      openCreateNote = function openCreateNote(): void {
        if (isNewCollection) {
          return;
        }

        setActionError("");
        navigateToTableRoute({ beforeId: undefined, kind: "create" });
      },
      openCreateNoteBefore = function openCreateNoteBefore(
        referenceNoteId: number,
      ): void {
        if (isNewCollection) {
          return;
        }

        setActionError("");
        navigateToTableRoute({ beforeId: referenceNoteId, kind: "create" });
      },
      // The create route carries the exact placement the user picked: "after" for
      // Insert note below (and the `a` shortcut), "before" for Add before. The
      // Position selector in the Note editor shows that same relationship rather
      // Than translating it into a different reference note.
      openCreateNoteAfter = function openCreateNoteAfter(
        referenceNoteId: number,
      ): void {
        if (isNewCollection) {
          return;
        }

        setActionError("");
        navigateToTableRoute({ afterId: referenceNoteId, kind: "create" });
      },
      openCreateNoteOverSlideshow = function openCreateNoteOverSlideshow(
        referenceNoteId: number,
      ): void {
        if (isNewCollection) {
          return;
        }

        setActionError("");
        navigateToTableRoute(
          slideshowRoute(referenceNoteId, { overlayCreate: true }),
        );
      },
      // Guarded exits share one prompt: navigating to another Note and closing
      // The editor both throw away whatever the form holds, so both ask the same
      // Question. "Keep editing" is the default, and the copy names what is
      // About to be lost.
      guardEditorExit = function guardEditorExit(action: () => void): void {
        if (confirmOpenRef.current) {
          return;
        }

        if (!editorDirtyReference.current) {
          action();
          return;
        }

        const { body, title } = discardPromptText(isCreateRoute(currentRoute));
        void requestConfirmation({
          body,
          cancelLabel: "Keep editing",
          confirmLabel: "Discard",
          title,
        }).then((confirmed) => {
          if (confirmed) {
            action();
          }
        });
      },
      navigateToAdjacentEdit = function navigateToAdjacentEdit(
        nextNoteId?: number,
      ): void {
        if (nextNoteId === undefined || nextNoteId === 0) {
          return;
        }

        Reflect.set(editorDirtyReference, "current", false);

        if (slideshowRouteActive) {
          navigateToTableRoute(
            slideshowRoute(nextNoteId, {
              overlayEdit: true,
              previewKind: currentRoute.previewKind,
            }),
            { replace: true },
          );
          return;
        }

        navigateToTableRoute(
          { kind: "edit", noteId: nextNoteId },
          { replace: true },
        );
      },
      jumpEditorToPosition = function jumpEditorToPosition(
        position: number,
      ): void {
        const target = editorList.at(position - 1);

        if (!target) {
          return;
        }

        guardEditorExit(() => {
          navigateToAdjacentEdit(target.id);
        });
      },
      editorCloseFocusNoteId = function editorCloseFocusNoteId(): number {
        // An edit shows the note it is acting on, including after stepping
        // Through notes with the previous/next arrows. A create has no note of
        // Its own, so it returns to the row the user was on. Either way, a
        // Target that no longer exists (moved to another collection, filtered
        // Out) falls back to the first row.
        const preferred = editingNoteId ?? lastRowFocusNoteIdRef.current;

        if (
          preferred !== undefined &&
          orderedNotes.some((note) => note.id === preferred)
        ) {
          return preferred;
        }

        return orderedNotes[0]?.id;
      },
      closeEditor = function closeEditor(): void {
        Reflect.set(editorDirtyReference, "current", false);

        if (slideshowRouteActive) {
          navigateToTableRoute(
            slideshowRoute(currentRoute.noteId, {
              previewKind: currentRoute.previewKind,
            }),
            { replace: true },
          );
          return;
        }

        // The overlay is about to unmount, so the cursor has to be handed back:
        // Record the row now and let the overlay effect focus it once the table is
        // No longer inert. Focusing here would be refused and leave <body> active.
        Reflect.set(editorCloseFocusRef, "current", {
          noteId: editorCloseFocusNoteId(),
        });
        navigateToTableRoute(emptyTableRoute(), { replace: true });
      },
      resetEditorOverlayScroll = function resetEditorOverlayScroll(): void {
        if (editorOverlayRef.current) {
          Reflect.set(editorOverlayRef.current, "scrollTop", 0);
        }
      };
    return {
      closeEditor,
      guardEditorExit,
      handleEditorDirtyChange,
      handleEditorImagePreviewChange,
      jumpEditorToPosition,
      navigateToAdjacentEdit,
      openCreateNote,
      openCreateNoteAfter,
      openCreateNoteBefore,
      openCreateNoteOverSlideshow,
      openEditor,
      resetEditorOverlayScroll,
    };
  },
  editorNavigationModule = {
    useEditorNavigation,
  };

export default editorNavigationModule;
