import tableRouteModule, { type TableRouteInput } from "./table-route";
import type UseNoteEditorControllerNavigationTypes from "./use-note-editor-controller-navigation-types";
import editorControllerHelpers from "./use-note-editor-controller-helpers";

type EditorNavigationContext =
  UseNoteEditorControllerNavigationTypes["EditorNavigationContext"];
type EditorNavigationHandlers =
  UseNoteEditorControllerNavigationTypes["EditorNavigationHandlers"];
type NavigationStateHandlers =
  UseNoteEditorControllerNavigationTypes["NavigationStateHandlers"];
type NavigationMovementHandlers =
  UseNoteEditorControllerNavigationTypes["NavigationMovementHandlers"];
type NavigationCreateHandlers =
  UseNoteEditorControllerNavigationTypes["NavigationCreateHandlers"];

const { emptyTableRoute, isCreateRoute } = tableRouteModule,
  { discardPromptText } = editorControllerHelpers,
  slideshowOverlayEditRoute = function slideshowOverlayEditRoute(
    context: EditorNavigationContext,
    noteId: number,
  ): TableRouteInput {
    return context.slideshowRoute(noteId, {
      overlayEdit: true,
      previewKind: context.currentRoute.previewKind,
    });
  },
  navigateReplacing = function navigateReplacing(
    context: EditorNavigationContext,
    route: TableRouteInput,
  ): void {
    context.navigateToTableRoute(route, { replace: true });
  },
  handleEditorDirtyChange = function handleEditorDirtyChange(
    context: EditorNavigationContext,
    isDirty: boolean,
  ): void {
    Reflect.set(context.editorDirtyReference, "current", isDirty);
  },
  handleEditorImagePreviewChange = function handleEditorImagePreviewChange(
    context: EditorNavigationContext,
    isOpen: boolean,
  ): void {
    Reflect.set(context.editorImagePreviewOpenReference, "current", isOpen);
  },
  openEditor = function openEditor(
    context: EditorNavigationContext,
    noteId: number,
  ): void {
    context.setActionError("");

    if (context.slideshowRouteActive) {
      context.navigateToTableRoute(slideshowOverlayEditRoute(context, noteId));
      return;
    }

    context.navigateToTableRoute({ kind: "edit", noteId });
  },
  openCreateRoute = function openCreateRoute(
    context: EditorNavigationContext,
    route: TableRouteInput,
  ): void {
    if (context.isNewCollection) {
      return;
    }

    context.setActionError("");
    context.navigateToTableRoute(route);
  },
  openCreateNote = function openCreateNote(
    context: EditorNavigationContext,
  ): void {
    openCreateRoute(context, { beforeId: undefined, kind: "create" });
  },
  openCreateNoteBefore = function openCreateNoteBefore(
    context: EditorNavigationContext,
    referenceNoteId: number,
  ): void {
    openCreateRoute(context, { beforeId: referenceNoteId, kind: "create" });
  },
  // The create route carries the exact placement the user picked: "after" for
  // Insert note below (and the `a` shortcut), "before" for Add before. The
  // Position selector in the Note editor shows that same relationship rather
  // Than translating it into a different reference note.
  openCreateNoteAfter = function openCreateNoteAfter(
    context: EditorNavigationContext,
    referenceNoteId: number,
  ): void {
    openCreateRoute(context, { afterId: referenceNoteId, kind: "create" });
  },
  openCreateNoteOverSlideshow = function openCreateNoteOverSlideshow(
    context: EditorNavigationContext,
    referenceNoteId: number,
  ): void {
    if (context.isNewCollection) {
      return;
    }

    context.setActionError("");
    context.navigateToTableRoute(
      context.slideshowRoute(referenceNoteId, { overlayCreate: true }),
    );
  },
  requestDiscardConfirmation = function requestDiscardConfirmation(
    context: EditorNavigationContext,
    action: () => void,
  ): void {
    const { body, title } = discardPromptText(
      isCreateRoute(context.currentRoute),
    );
    void context
      .requestConfirmation({
        body,
        cancelLabel: "Keep editing",
        confirmLabel: "Discard",
        title,
      })
      .then((confirmed) => {
        if (confirmed) {
          action();
        }
      });
  },
  // Guarded exits share one prompt: navigating to another Note and closing
  // The editor both throw away whatever the form holds, so both ask the same
  // Question. "Keep editing" is the default, and the copy names what is
  // About to be lost.
  guardEditorExit = function guardEditorExit(
    context: EditorNavigationContext,
    action: () => void,
  ): void {
    if (context.confirmOpenRef.current) {
      return;
    }

    if (!context.editorDirtyReference.current) {
      action();
      return;
    }

    requestDiscardConfirmation(context, action);
  },
  navigateToAdjacentEdit = function navigateToAdjacentEdit(
    context: EditorNavigationContext,
    nextNoteId?: number,
  ): void {
    if (nextNoteId === undefined || nextNoteId === 0) {
      return;
    }

    Reflect.set(context.editorDirtyReference, "current", false);

    if (context.slideshowRouteActive) {
      navigateReplacing(
        context,
        slideshowOverlayEditRoute(context, nextNoteId),
      );
      return;
    }

    navigateReplacing(context, { kind: "edit", noteId: nextNoteId });
  },
  jumpEditorToPosition = function jumpEditorToPosition(
    context: EditorNavigationContext,
    position: number,
  ): void {
    const target = context.editorList.at(position - 1);

    if (!target) {
      return;
    }

    guardEditorExit(context, () => {
      navigateToAdjacentEdit(context, target.id);
    });
  },
  editorCloseFocusNoteId = function editorCloseFocusNoteId(
    context: EditorNavigationContext,
  ): number {
    // An edit shows the note it is acting on, including after stepping
    // Through notes with the previous/next arrows. A create has no note of
    // Its own, so it returns to the row the user was on. Either way, a
    // Target that no longer exists (moved to another collection, filtered
    // Out) falls back to the first row.
    const preferred =
      context.editingNoteId ?? context.lastRowFocusNoteIdRef.current;

    if (
      preferred !== undefined &&
      context.orderedNotes.some((note) => note.id === preferred)
    ) {
      return preferred;
    }

    return context.orderedNotes[0]?.id;
  },
  closeSlideshowEditor = function closeSlideshowEditor(
    context: EditorNavigationContext,
  ): void {
    navigateReplacing(
      context,
      context.slideshowRoute(context.currentRoute.noteId, {
        previewKind: context.currentRoute.previewKind,
      }),
    );
  },
  closeEditorAction = function closeEditorAction(
    context: EditorNavigationContext,
  ): void {
    Reflect.set(context.editorDirtyReference, "current", false);

    if (context.slideshowRouteActive) {
      closeSlideshowEditor(context);
      return;
    }

    // The overlay is about to unmount, so the cursor has to be handed back:
    // Record the row now and let the overlay effect focus it once the table is
    // No longer inert. Focusing here would be refused and leave <body> active.
    Reflect.set(context.editorCloseFocusRef, "current", {
      noteId: editorCloseFocusNoteId(context),
    });
    navigateReplacing(context, emptyTableRoute());
  },
  resetEditorOverlayScroll = function resetEditorOverlayScroll(
    context: EditorNavigationContext,
  ): void {
    if (context.editorOverlayRef.current) {
      Reflect.set(context.editorOverlayRef.current, "scrollTop", 0);
    }
  },
  createNavigationStateHandlers = function createNavigationStateHandlers(
    context: EditorNavigationContext,
  ): NavigationStateHandlers {
    return {
      closeEditor: (): void => {
        closeEditorAction(context);
      },
      guardEditorExit: (action): void => {
        guardEditorExit(context, action);
      },
      handleEditorDirtyChange: (isDirty): void => {
        handleEditorDirtyChange(context, isDirty);
      },
      handleEditorImagePreviewChange: (isOpen): void => {
        handleEditorImagePreviewChange(context, isOpen);
      },
    };
  },
  createNavigationMovementHandlers = function createNavigationMovementHandlers(
    context: EditorNavigationContext,
  ): NavigationMovementHandlers {
    return {
      jumpEditorToPosition: (position): void => {
        jumpEditorToPosition(context, position);
      },
      navigateToAdjacentEdit: (nextNoteId): void => {
        navigateToAdjacentEdit(context, nextNoteId);
      },
      openCreateNote: (): void => {
        openCreateNote(context);
      },
      openCreateNoteAfter: (referenceNoteId): void => {
        openCreateNoteAfter(context, referenceNoteId);
      },
    };
  },
  createNavigationCreateHandlers = function createNavigationCreateHandlers(
    context: EditorNavigationContext,
  ): NavigationCreateHandlers {
    return {
      openCreateNoteBefore: (referenceNoteId): void => {
        openCreateNoteBefore(context, referenceNoteId);
      },
      openCreateNoteOverSlideshow: (referenceNoteId): void => {
        openCreateNoteOverSlideshow(context, referenceNoteId);
      },
      openEditor: (noteId): void => {
        openEditor(context, noteId);
      },
      resetEditorOverlayScroll: (): void => {
        resetEditorOverlayScroll(context);
      },
    };
  },
  createEditorNavigationHandlers = function createEditorNavigationHandlers(
    context: EditorNavigationContext,
  ): EditorNavigationHandlers {
    return {
      ...createNavigationStateHandlers(context),
      ...createNavigationMovementHandlers(context),
      ...createNavigationCreateHandlers(context),
    };
  },
  editorNavigationHelpersModule = {
    createEditorNavigationHandlers,
  };

export default editorNavigationHelpersModule;
