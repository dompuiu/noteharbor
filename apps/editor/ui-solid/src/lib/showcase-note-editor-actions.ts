/* oxlint-disable typescript/prefer-readonly-parameter-types -- The showcase-note-editor-actions module keeps the ported React structure and co-located handlers. */
import type DomainTypes from "../types/domain";
import type { Navigator } from "@solidjs/router";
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
  readonly confirm: (optionsSolid: {
    readonly title: string;
    readonly body: string;
    readonly confirmLabel?: string;
    readonly cancelLabel?: string;
  }) => Promise<boolean>;
  readonly confirmOpen: boolean;
  readonly location: NoteEditorActionLocation;
  readonly navigate: Navigator;
  readonly onTreeLoaded: (nodes: readonly DomainTypes.ShowcaseNode[]) => void;
  readonly refreshShowcases?: () => Promise<void>;
  readonly reportActionError: (errorSolid: unknown, fallback: string) => void;
  readonly showcaseId: number;
  readonly toastHost: UiTypes.ToastHandle | undefined;
}

interface NavigateNoteEditorOptions {
  readonly replace?: boolean;
}

const { refreshShowcaseRail: refreshShowcaseRailSolid } =
    showcaseNoteEditorHelpersModule,
  { noteEditorHash: noteEditorHashSolid } = routesModule,
  { getShowcaseTree: getShowcaseTreeSolid } = apiModule,
  navigateNoteEditorSolid = function navigateNoteEditorSolid(
    contextSolid: NoteEditorActionContext,
    noteIdSolid: number | undefined,
    optionsSolid: NavigateNoteEditorOptions = {},
  ): void {
    let hashSolid = "";
    if (noteIdSolid !== undefined) {
      hashSolid = noteEditorHashSolid(noteIdSolid);
    }
    contextSolid.navigate(
      `${contextSolid.location.pathname}${contextSolid.location.search}${hashSolid}`,
      { replace: optionsSolid.replace ?? false },
    );
  },
  closeNoteEditorForSolid = function closeNoteEditorForSolid(
    contextSolid: NoteEditorActionContext,
  ): void {
    navigateNoteEditorSolid(contextSolid, undefined, { replace: true });
  },
  openNoteEditorForSolid = function openNoteEditorForSolid(
    contextSolid: NoteEditorActionContext,
    noteSolid?: DomainTypes.Note,
    nodeIdSolid?: number,
  ): void {
    if (noteSolid?.id === undefined || noteSolid.id === 0) {
      return;
    }
    Reflect.set(
      contextSolid.noteEditorReturnNodeIdReference,
      "current",
      nodeIdSolid,
    );
    navigateNoteEditorSolid(contextSolid, noteSolid.id);
  },
  confirmNoteEditorDiscardSolid = function confirmNoteEditorDiscardSolid(
    contextSolid: NoteEditorActionContext,
    actionSolid: () => void,
  ): void {
    void contextSolid
      .confirm({
        body: "Your changes will be lost.",
        cancelLabel: "Keep editing",
        confirmLabel: "Discard",
        title: "Discard changes?",
      })
      .then((isConfirmedSolid: boolean) => {
        if (isConfirmedSolid) {
          actionSolid();
        }
      });
  },
  // Closing discards the form, so an edited Note asks first, with Keep editing
  // As the safe default, exactly like the Table screen's editor overlay.
  guardNoteEditorExitForSolid = function guardNoteEditorExitForSolid(
    contextSolid: NoteEditorActionContext,
    actionSolid: () => void,
  ): void {
    if (contextSolid.confirmOpen) {
      return;
    }
    if (!contextSolid.noteEditorDirtyReference.current) {
      actionSolid();
      return;
    }
    confirmNoteEditorDiscardSolid(contextSolid, actionSolid);
  },
  setNoteEditorDirtySolid = function setNoteEditorDirtySolid(
    contextSolid: NoteEditorActionContext,
    isDirtySolid: boolean,
  ): void {
    Reflect.set(contextSolid.noteEditorDirtyReference, "current", isDirtySolid);
  },
  refreshSavedNoteTreeSolid = async function refreshSavedNoteTreeSolid(
    contextSolid: NoteEditorActionContext,
  ): Promise<void> {
    try {
      const treeSolid = await getShowcaseTreeSolid(contextSolid.showcaseId);
      contextSolid.onTreeLoaded(treeSolid.nodes);
    } catch (error) {
      contextSolid.reportActionError(error, "Could not refresh the showcase.");
    }
  },
  handleNoteSavedForSolid = async function handleNoteSavedForSolid(
    contextSolid: NoteEditorActionContext,
    resultSolid: SaveSuccessResult,
  ): Promise<void> {
    if (resultSolid.intent !== "stay") {
      closeNoteEditorForSolid(contextSolid);
      contextSolid.toastHost?.show("Note saved", "success");
    }
    await refreshSavedNoteTreeSolid(contextSolid);
    void refreshShowcaseRailSolid(contextSolid.refreshShowcases);
  },
  showcaseNoteEditorActionsModuleSolid = {
    closeNoteEditorFor: closeNoteEditorForSolid,
    guardNoteEditorExitFor: guardNoteEditorExitForSolid,
    handleNoteSavedFor: handleNoteSavedForSolid,
    openNoteEditorFor: openNoteEditorForSolid,
    setNoteEditorDirty: setNoteEditorDirtySolid,
  };

export default showcaseNoteEditorActionsModuleSolid;
