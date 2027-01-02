import type { JSX } from "@solidjs/web";
import allNotesScreenActionsModule from "./all-notes-screen-actions";
import allNotesScreenColumnsModule from "./all-notes-screen-columns";
import allNotesScreenEditorsModule from "./all-notes-screen-editors";
import allNotesScreenEscapeModule from "./all-notes-screen-escape";
import allNotesScreenMoveModule from "./all-notes-screen-move";
import allNotesScreenQueryModule from "./all-notes-screen-query";
import allNotesScreenSlideshowModule from "./all-notes-screen-slideshow";

type ScreenServices = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesScreenServices
>;
type QueryBase = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesQueryBase
>;
type QueryDetails = ReturnType<
  typeof allNotesScreenQueryModule.useAllNotesQueryDetails
>;
type QueryGroup = Readonly<{
  readonly base: QueryBase;
  readonly details: QueryDetails;
  readonly slideshow: ReturnType<
    typeof allNotesScreenSlideshowModule.useAllNotesSlideshowModel
  >;
  readonly status: ReturnType<
    typeof allNotesScreenQueryModule.useAllNotesStatusModel
  >;
}>;
type EditorsGroup = Readonly<{
  readonly createOverlay: ReturnType<
    typeof allNotesScreenEditorsModule.useAllNotesCreateOverlay
  >;
  readonly editHandlers: ReturnType<
    typeof allNotesScreenEditorsModule.useAllNotesEditHandlers
  >;
  readonly editState: ReturnType<
    typeof allNotesScreenEditorsModule.useAllNotesEditState
  >;
  readonly editorReferences: ReturnType<
    typeof allNotesScreenEditorsModule.useAllNotesEditorReferences
  >;
}>;
type MoveGroup = Readonly<{
  readonly actions: ReturnType<
    typeof allNotesScreenActionsModule.useAllNotesScreenActions
  >;
  readonly moveHandlers: ReturnType<
    typeof allNotesScreenMoveModule.useAllNotesMoveHandlers
  >;
  readonly moveState: ReturnType<
    typeof allNotesScreenMoveModule.useAllNotesMoveState
  >;
}>;
type ColumnActions = ReturnType<
  typeof allNotesScreenColumnsModule.useAllNotesColumnActions
>;

interface AllNotesScreenModel {
  readonly columnActions: ColumnActions;
  readonly editors: EditorsGroup;
  readonly move: MoveGroup;
  readonly query: QueryGroup;
  readonly renderConfirmationDialog: () => JSX.Element;
}

const {
    useAllNotesQueryBase,
    useAllNotesQueryDetails,
    useAllNotesScreenServices,
    useAllNotesStatusModel,
  } = allNotesScreenQueryModule,
  {
    useAllNotesCreateOverlay,
    useAllNotesEditHandlers,
    useAllNotesEditState,
    useAllNotesEditorReferences,
  } = allNotesScreenEditorsModule,
  { useAllNotesMoveHandlers, useAllNotesMoveState } = allNotesScreenMoveModule,
  { useAllNotesScreenActions } = allNotesScreenActionsModule,
  { useAllNotesSlideshowModel } = allNotesScreenSlideshowModule,
  { useAllNotesColumnActions } = allNotesScreenColumnsModule,
  { useAllNotesEscapeHandler } = allNotesScreenEscapeModule,
  useAllNotesQueryGroup = function useAllNotesQueryGroup(
    services: ScreenServices,
  ): QueryGroup {
    const base = useAllNotesQueryBase(services.collections, services.notesData),
      details = useAllNotesQueryDetails(base),
      status = useAllNotesStatusModel(base, details),
      slideshow = useAllNotesSlideshowModel(base, details, services.location);
    return { base, details, slideshow, status };
  },
  useAllNotesEditorsGroup = function useAllNotesEditorsGroup(
    base: QueryBase,
    services: ScreenServices,
  ): EditorsGroup {
    const { confirmation, toast } = services,
      editorReferences = useAllNotesEditorReferences(),
      editState = useAllNotesEditState(confirmation, editorReferences),
      createOverlay = useAllNotesCreateOverlay(base, editorReferences),
      editHandlers = useAllNotesEditHandlers(base, toast, editState);
    useAllNotesEscapeHandler({
      base,
      createOverlay,
      editState,
      editorReferences,
    });
    return { createOverlay, editHandlers, editState, editorReferences };
  },
  useAllNotesMoveGroup = function useAllNotesMoveGroup(
    base: QueryBase,
    services: ScreenServices,
  ): MoveGroup {
    const moveState = useAllNotesMoveState(),
      moveHandlers = useAllNotesMoveHandlers(base, services.toast, moveState),
      actions = useAllNotesScreenActions(base, services, moveState);
    return { actions, moveHandlers, moveState };
  },
  useAllNotesScreenModel =
    function useAllNotesScreenModel(): AllNotesScreenModel {
      const services = useAllNotesScreenServices(),
        query = useAllNotesQueryGroup(services),
        editors = useAllNotesEditorsGroup(query.base, services),
        move = useAllNotesMoveGroup(query.base, services),
        columnActions = useAllNotesColumnActions({
          base: query.base,
          details: query.details,
        });
      return {
        columnActions,
        editors,
        move,
        query,
        renderConfirmationDialog: services.confirmationDialog,
      };
    },
  allNotesScreenModelModule = {
    useAllNotesScreenModel,
  };

export default allNotesScreenModelModule;
