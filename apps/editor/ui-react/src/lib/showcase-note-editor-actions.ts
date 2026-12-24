import type DomainTypes from "../types/domain";
import type { NavigateFunction } from "react-router-dom";
import type { SaveSuccessResult } from "./note-form";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import routesModule from "./routes";
import showcaseNoteEditorHelpersModule from "./use-showcase-note-editor-helpers";

interface NoteEditorActionLocation {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
}

interface NoteEditorActionReferences {
  readonly noteEditorDirtyReference: LockedReferenceObject<boolean>;
  readonly noteEditorReturnNodeIdReference: LockedReferenceObject<
    number | undefined
  >;
}

interface NoteEditorActionContext extends NoteEditorActionReferences {
  readonly confirm: (options: {
    readonly title: string;
    readonly body: string;
    readonly confirmLabel?: string;
    readonly cancelLabel?: string;
  }) => Promise<boolean>;
  readonly confirmOpen: boolean;
  readonly location: NoteEditorActionLocation;
  readonly navigate: NavigateFunction;
  readonly onTreeLoaded: (nodes: readonly DomainTypes.ShowcaseNode[]) => void;
  readonly refreshShowcases?: () => Promise<void>;
  readonly reportActionError: (error: unknown, fallback: string) => void;
  readonly showcaseId: number;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

interface NavigateNoteEditorOptions {
  readonly replace?: boolean;
}

const { refreshShowcaseRail } = showcaseNoteEditorHelpersModule,
  { noteEditorHash } = routesModule,
  { getShowcaseTree } = apiModule,
  navigateNoteEditor = function navigateNoteEditor(
    context: NoteEditorActionContext,
    noteId: number | undefined,
    options: NavigateNoteEditorOptions = {},
  ): void {
    let hash = "";
    if (noteId !== undefined) {
      hash = noteEditorHash(noteId);
    }
    void context.navigate(
      {
        hash,
        pathname: context.location.pathname,
        search: context.location.search,
      },
      { replace: options.replace ?? false },
    );
  },
  closeNoteEditorFor = function closeNoteEditorFor(
    context: NoteEditorActionContext,
  ): void {
    navigateNoteEditor(context, undefined, { replace: true });
  },
  openNoteEditorFor = function openNoteEditorFor(
    context: NoteEditorActionContext,
    note?: DomainTypes.Note,
    nodeId?: number,
  ): void {
    if (note?.id === undefined || note.id === 0) {
      return;
    }
    Reflect.set(context.noteEditorReturnNodeIdReference, "current", nodeId);
    navigateNoteEditor(context, note.id);
  },
  confirmNoteEditorDiscard = function confirmNoteEditorDiscard(
    context: NoteEditorActionContext,
    action: () => void,
  ): void {
    void context
      .confirm({
        body: "Your changes will be lost.",
        cancelLabel: "Keep editing",
        confirmLabel: "Discard",
        title: "Discard changes?",
      })
      .then((isConfirmed: boolean) => {
        if (isConfirmed) {
          action();
        }
      });
  },
  // Closing discards the form, so an edited Note asks first, with Keep editing
  // As the safe default, exactly like the Table screen's editor overlay.
  guardNoteEditorExitFor = function guardNoteEditorExitFor(
    context: NoteEditorActionContext,
    action: () => void,
  ): void {
    if (context.confirmOpen) {
      return;
    }
    if (!context.noteEditorDirtyReference.current) {
      action();
      return;
    }
    confirmNoteEditorDiscard(context, action);
  },
  setNoteEditorDirty = function setNoteEditorDirty(
    context: NoteEditorActionContext,
    isDirty: boolean,
  ): void {
    Reflect.set(context.noteEditorDirtyReference, "current", isDirty);
  },
  refreshSavedNoteTree = async function refreshSavedNoteTree(
    context: NoteEditorActionContext,
  ): Promise<void> {
    try {
      const tree = await getShowcaseTree(context.showcaseId);
      context.onTreeLoaded(tree.nodes);
    } catch (error) {
      context.reportActionError(error, "Could not refresh the showcase.");
    }
  },
  handleNoteSavedFor = async function handleNoteSavedFor(
    context: NoteEditorActionContext,
    result: SaveSuccessResult,
  ): Promise<void> {
    if (result.intent !== "stay") {
      closeNoteEditorFor(context);
      context.toastHost?.current?.show("Note saved", "success");
    }
    await refreshSavedNoteTree(context);
    void refreshShowcaseRail(context.refreshShowcases);
  },
  showcaseNoteEditorActionsModule = {
    closeNoteEditorFor,
    guardNoteEditorExitFor,
    handleNoteSavedFor,
    openNoteEditorFor,
    setNoteEditorDirty,
  };

export default showcaseNoteEditorActionsModule;
