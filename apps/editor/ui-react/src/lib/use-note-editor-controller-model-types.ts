import type { Dispatch, RefObject, SetStateAction } from "react";
import type { TableRoute, TableRouteInput } from "./table-route";
import type DomainTypes from "../types/domain";
import type { SaveSuccessResult } from "./note-form";
import type editorActionsModule from "./use-note-editor-controller-actions";
import type editorControllerStateModule from "./use-note-editor-controller-state";
import type editorNavigationModule from "./use-note-editor-controller-navigation";

interface ConfirmOptions {
  readonly body?: string;
  readonly cancelLabel?: string;
  readonly children?: LockedReactNode;
  readonly confirmLabel?: string;
  readonly title: string;
}

interface UseNoteEditorControllerOptions {
  readonly confirmOpenRef: LockedReferenceObject<boolean>;
  readonly currentRoute: TableRoute;
  readonly deferredRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly editorCloseFocusRef: LockedReferenceObject<
    { readonly noteId: number | undefined } | undefined
  >;
  readonly editorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly handleDeleteNote: (
    noteId: number,
    options?: { readonly fromSlideshow?: boolean },
  ) => Promise<boolean>;
  readonly isNewCollection: boolean;
  readonly lastRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly navigateToTableRoute: (
    route: TableRouteInput,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly notes: readonly DomainTypes.Note[];
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly requestConfirmation: (options: ConfirmOptions) => Promise<boolean>;
  readonly setActionError: (message: string) => void;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
  readonly setSelectedIds: Dispatch<SetStateAction<readonly number[]>>;
  readonly showToast: (message: LockedReactNode) => void;
  readonly slideshowRoute: (
    noteId: number | undefined,
    overrides?: Readonly<Partial<TableRoute>>,
  ) => TableRouteInput;
  readonly slideshowNotes: readonly DomainTypes.Note[];
  readonly slideshowRouteActive: boolean;
}

interface UseNoteEditorControllerResult {
  readonly closeEditor: () => void;
  readonly closeEditorRef: RefObject<(() => void) | undefined>;
  readonly createPositionMode: "before" | "end" | "after";
  readonly createPositionReferenceId: number | undefined;
  readonly creatingNote: boolean;
  readonly currentEditingNotePosition: number | undefined;
  readonly editingNoteId: number | undefined;
  readonly editorOverlayOpen: boolean;
  readonly guardEditorExit: (action: () => void) => void;
  readonly handleAddBeforeEditingNote: () => void;
  readonly handleDeleteEditingNote: () => Promise<void>;
  readonly handleEditorDirtyChange: (isDirty: boolean) => void;
  readonly handleEditorImagePreviewChange: (isOpen: boolean) => void;
  readonly handleSaveEditedNote: (result: SaveSuccessResult) => void;
  readonly jumpEditorToPosition: (position: number) => void;
  readonly navigateToAdjacentEdit: (nextNoteId?: number) => void;
  readonly nextEditingNoteId: number | undefined;
  readonly openCreateNote: () => void;
  readonly openCreateNoteAfter: (referenceNoteId: number) => void;
  readonly openCreateNoteBefore: (referenceNoteId: number) => void;
  readonly openCreateNoteOverSlideshow: (referenceNoteId: number) => void;
  readonly openEditor: (noteId: number) => void;
  readonly previousEditingNoteId: number | undefined;
  readonly resetEditorOverlayScroll: () => void;
  readonly totalNotesInEditorList: number;
}

interface EditorKeyHandlerOptions {
  readonly guardEditorExit: (action: () => void) => void;
  readonly options: UseNoteEditorControllerOptions;
  readonly state: EditorControllerStateView;
}

type EditorControllerState = ReturnType<
  typeof editorControllerStateModule.useEditorState
>;

interface EditorControllerStateView {
  readonly closeEditorReference: LockedReferenceObject<
    (() => void) | undefined
  >;
  readonly createPositionMode: "before" | "end" | "after";
  readonly createPositionReferenceId: number | undefined;
  readonly creatingNote: boolean;
  readonly currentEditingNotePosition: number | undefined;
  readonly editingNoteId: number | undefined;
  readonly editorDirtyReference: LockedReferenceObject<boolean>;
  readonly editorImagePreviewOpenReference: LockedReferenceObject<boolean>;
  readonly editorList: readonly DomainTypes.Note[];
  readonly editorOverlayOpen: boolean;
  readonly nextEditingNoteId: number | undefined;
  readonly previousEditingNoteId: number | undefined;
  readonly totalNotesInEditorList: number;
}
type EditorControllerNavigation = ReturnType<
  typeof editorNavigationModule.useEditorNavigation
>;
type EditorControllerActions = ReturnType<
  typeof editorActionsModule.useEditorActions
>;
type EditorNavigationOptions = Parameters<
  typeof editorNavigationModule.useEditorNavigation
>[0];
type EditorActionOptions = Parameters<
  typeof editorActionsModule.useEditorActions
>[0];
type EditorNavigationOptionData = Pick<
  EditorNavigationOptions,
  | "confirmOpenRef"
  | "currentRoute"
  | "editorCloseFocusRef"
  | "editorOverlayRef"
  | "isNewCollection"
  | "lastRowFocusNoteIdRef"
  | "navigateToTableRoute"
  | "requestConfirmation"
  | "setActionError"
  | "slideshowRoute"
  | "slideshowRouteActive"
>;
type EditorNavigationOptionState = Pick<
  EditorNavigationOptions,
  | "editingNoteId"
  | "editorDirtyReference"
  | "editorImagePreviewOpenReference"
  | "editorList"
  | "orderedNotes"
>;
type EditorActionOptionData = Pick<
  EditorActionOptions,
  | "currentRoute"
  | "deferredRowFocusNoteIdRef"
  | "editingNoteId"
  | "editorDirtyReference"
  | "handleDeleteNote"
  | "navigateToTableRoute"
  | "setNotes"
  | "setSelectedIds"
  | "showToast"
  | "slideshowRoute"
  | "slideshowRouteActive"
>;
type EditorActionOptionNavigation = Pick<
  EditorActionOptions,
  "guardEditorExit" | "openCreateNoteBefore" | "openCreateNoteOverSlideshow"
>;
interface EditorControllerResultGroups {
  readonly actions: EditorControllerActions;
  readonly navigation: EditorControllerNavigation;
  readonly state: EditorControllerStateView;
}
type EditorControllerStateResult = Pick<
  UseNoteEditorControllerResult,
  | "closeEditorRef"
  | "createPositionMode"
  | "createPositionReferenceId"
  | "creatingNote"
  | "currentEditingNotePosition"
  | "editingNoteId"
  | "editorOverlayOpen"
  | "nextEditingNoteId"
  | "previousEditingNoteId"
  | "totalNotesInEditorList"
>;
type EditorControllerNavigationResult = Pick<
  UseNoteEditorControllerResult,
  | "closeEditor"
  | "guardEditorExit"
  | "handleEditorDirtyChange"
  | "handleEditorImagePreviewChange"
  | "jumpEditorToPosition"
  | "navigateToAdjacentEdit"
  | "openCreateNote"
  | "openCreateNoteAfter"
  | "openCreateNoteBefore"
  | "openCreateNoteOverSlideshow"
  | "openEditor"
  | "resetEditorOverlayScroll"
>;
type EditorControllerActionResult = Pick<
  UseNoteEditorControllerResult,
  | "handleAddBeforeEditingNote"
  | "handleDeleteEditingNote"
  | "handleSaveEditedNote"
>;

export default interface UseNoteEditorControllerModelTypes {
  readonly UseNoteEditorControllerOptions: UseNoteEditorControllerOptions;
  readonly UseNoteEditorControllerResult: UseNoteEditorControllerResult;
  readonly EditorControllerState: EditorControllerState;
  readonly EditorControllerStateView: EditorControllerStateView;
  readonly EditorKeyHandlerOptions: EditorKeyHandlerOptions;
  readonly EditorControllerNavigation: EditorControllerNavigation;
  readonly EditorControllerActions: EditorControllerActions;
  readonly EditorNavigationOptionData: EditorNavigationOptionData;
  readonly EditorNavigationOptionState: EditorNavigationOptionState;
  readonly EditorActionOptionData: EditorActionOptionData;
  readonly EditorActionOptionNavigation: EditorActionOptionNavigation;
  readonly EditorControllerResultGroups: EditorControllerResultGroups;
  readonly EditorControllerStateResult: EditorControllerStateResult;
  readonly EditorControllerNavigationResult: EditorControllerNavigationResult;
  readonly EditorControllerActionResult: EditorControllerActionResult;
}
