import type { TableRoute, TableRouteInput } from "./table-route";
import type DomainTypes from "../types/domain";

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

type NavigationStateHandlers = Pick<
  EditorNavigationHandlers,
  | "closeEditor"
  | "guardEditorExit"
  | "handleEditorDirtyChange"
  | "handleEditorImagePreviewChange"
>;
type NavigationMovementHandlers = Pick<
  EditorNavigationHandlers,
  | "jumpEditorToPosition"
  | "navigateToAdjacentEdit"
  | "openCreateNote"
  | "openCreateNoteAfter"
>;
type NavigationCreateHandlers = Pick<
  EditorNavigationHandlers,
  | "openCreateNoteBefore"
  | "openCreateNoteOverSlideshow"
  | "openEditor"
  | "resetEditorOverlayScroll"
>;

export default interface UseNoteEditorControllerNavigationTypes {
  readonly EditorNavigationContext: EditorNavigationContext;
  readonly EditorNavigationHandlers: EditorNavigationHandlers;
  readonly NavigationStateHandlers: NavigationStateHandlers;
  readonly NavigationMovementHandlers: NavigationMovementHandlers;
  readonly NavigationCreateHandlers: NavigationCreateHandlers;
}
