"use no memo";

import { useEffect, useEffectEvent, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type DomainTypes from "../types/domain";
import type { EditingNote } from "./showcase-screen";
import type { SaveSuccessResult } from "./note-form";
import type UiTypes from "../types/ui";
import editableElementModule from "./editable-element";
import routesModule from "./routes";
import showcaseNoteEditorActionsModule from "./showcase-note-editor-actions";
import showcaseNoteEditorHelpersModule from "./use-showcase-note-editor-helpers";

interface UseShowcaseNoteEditorOptions {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly confirmOpen: boolean;
  readonly confirm: (options: {
    readonly title: string;
    readonly body: string;
    readonly confirmLabel?: string;
    readonly cancelLabel?: string;
  }) => Promise<boolean>;
  readonly showcaseId: number;
  readonly loading: boolean;
  readonly loadError: string;
  readonly onTreeLoaded: (nodes: readonly DomainTypes.ShowcaseNode[]) => void;
  readonly refreshShowcases?: () => Promise<void>;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
  readonly reportActionError: (error: unknown, fallback: string) => void;
}

interface NoteEditorLocation {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
}

interface NoteEditorReferences {
  readonly noteEditorDirtyReference: LockedReferenceObject<boolean>;
  readonly noteEditorOverlayReference: LockedReferenceObject<LockedHTMLElement | null>;
  readonly noteEditorReturnNodeIdReference: LockedReferenceObject<
    number | undefined
  >;
}

interface NoteEditorContext
  extends UseShowcaseNoteEditorOptions, NoteEditorReferences {
  readonly location: NoteEditorLocation;
  readonly navigate: ReturnType<typeof useNavigate>;
}

interface ShowcaseNoteEditorResult {
  readonly closeNoteEditor: () => void;
  readonly editingNote: EditingNote | undefined;
  readonly guardNoteEditorExit: (action: () => void) => void;
  readonly handleNoteEditorDirtyChange: (isDirty: boolean) => void;
  readonly handleNoteSaved: ({ intent }: SaveSuccessResult) => Promise<void>;
  readonly noteEditorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly openNoteEditor: (note?: DomainTypes.Note, nodeId?: number) => void;
}

const { resolveEditingNote, restoreShowcaseCardFocus } =
    showcaseNoteEditorHelpersModule,
  { parseNoteEditorHash } = routesModule,
  {
    closeNoteEditorFor,
    guardNoteEditorExitFor,
    handleNoteSavedFor,
    openNoteEditorFor,
    setNoteEditorDirty,
  } = showcaseNoteEditorActionsModule,
  { isEditableElement } = editableElementModule,
  useNoteEditorReferences =
    function useNoteEditorReferences(): NoteEditorReferences {
      const noteEditorReturnNodeIdReference = useRef<number | undefined>(
          undefined,
        ),
        noteEditorOverlayReference = useRef<LockedHTMLElement | null>(null),
        noteEditorDirtyReference = useRef(false);
      return {
        noteEditorDirtyReference,
        noteEditorOverlayReference,
        noteEditorReturnNodeIdReference,
      };
    },
  // Closing returns focus to the card the menu belonged to, so the canvas
  // Picks up where the collector left it. Opening from a `#edit/<noteId>` URL
  // Has no menu hand-off, so the tree-resolved card fills the gap.
  restoreNoteEditorReturnFocus = function restoreNoteEditorReturnFocus(
    returnNodeIdReference: LockedReferenceObject<number | undefined>,
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
    editingNote: EditingNote | undefined,
  ): void {
    if (editingNote !== undefined) {
      if (returnNodeIdReference.current === undefined) {
        Reflect.set(returnNodeIdReference, "current", editingNote.nodeId);
      }
      return;
    }
    const nodeId = returnNodeIdReference.current;
    if (nodeId === undefined) {
      return;
    }
    Reflect.set(returnNodeIdReference, "current", undefined);
    restoreShowcaseCardFocus(sectionReference, nodeId);
  },
  useNoteEditorReturnFocusEffect = function useNoteEditorReturnFocusEffect(
    context: NoteEditorContext,
    editingNote: EditingNote | undefined,
  ): void {
    const { noteEditorReturnNodeIdReference, sectionRef } = context;
    useEffect(() => {
      restoreNoteEditorReturnFocus(
        noteEditorReturnNodeIdReference,
        sectionRef,
        editingNote,
      );
    }, [editingNote, noteEditorReturnNodeIdReference, sectionRef]);
  },
  shouldResetStaleEditorHash = function shouldResetStaleEditorHash(
    context: Pick<NoteEditorContext, "loadError" | "loading">,
    editingNote: EditingNote | undefined,
    editingNoteId: number | undefined,
  ): boolean {
    return (
      !context.loading &&
      !context.loadError &&
      editingNoteId !== undefined &&
      editingNote === undefined
    );
  },
  navigateToStaleEditorHash = function navigateToStaleEditorHash(
    navigate: NoteEditorContext["navigate"],
    pathname: string,
    search: string,
  ): void {
    void navigate({ hash: "", pathname, search }, { replace: true });
  },
  // A `#edit/<noteId>` whose Note is not in this Showcase (deleted, or a stale
  // Bookmark) falls back to the canvas, matching a `?node=` that no longer
  // Resolves.
  useNoteEditorStaleHashEffect = function useNoteEditorStaleHashEffect(
    context: NoteEditorContext,
    editingNote: EditingNote | undefined,
    editingNoteId: number | undefined,
  ): void {
    const { loadError, loading, location, navigate } = context;
    useEffect(() => {
      const state = { loadError, loading };
      if (!shouldResetStaleEditorHash(state, editingNote, editingNoteId)) {
        return;
      }
      navigateToStaleEditorHash(navigate, location.pathname, location.search);
    }, [editingNote, editingNoteId, loadError, loading, location, navigate]);
  },
  doesBlurEditableEditorField = function doesBlurEditableEditorField(
    overlayReference: LockedReferenceObject<LockedHTMLElement | null>,
  ): boolean {
    const { activeElement } = document;
    if (
      activeElement instanceof HTMLElement &&
      isEditableElement(activeElement) &&
      overlayReference.current?.contains(activeElement) === true
    ) {
      activeElement.blur();
      return true;
    }
    return false;
  },
  handleEditorEscape = function handleEditorEscape(
    context: NoteEditorContext,
    event: LockedDOMKeyboardEvent,
  ): void {
    if (
      event.key !== "Escape" ||
      context.confirmOpen ||
      doesBlurEditableEditorField(context.noteEditorOverlayReference)
    ) {
      return;
    }
    guardNoteEditorExitFor(
      context,
      closeNoteEditorFor.bind(undefined, context),
    );
  },
  // Escape belongs to the editor while it is open: a focused field gets the
  // First press (blur keeps the collector in the editor), and a second press
  // Asks to discard or closes an untouched form.
  useNoteEditorKeyboardEffect = function useNoteEditorKeyboardEffect(
    context: NoteEditorContext,
    editingNote: EditingNote | undefined,
  ): void {
    const handleEditorKeyDown = useEffectEvent(
      (event: LockedDOMKeyboardEvent) => {
        handleEditorEscape(context, event);
      },
    );
    useEffect(() => {
      if (editingNote !== undefined) {
        addEventListener("keydown", handleEditorKeyDown);
      }
      return (): void => {
        removeEventListener("keydown", handleEditorKeyDown);
      };
    }, [editingNote]);
  },
  buildNoteEditorResult = function buildNoteEditorResult(
    context: NoteEditorContext,
    editingNote: EditingNote | undefined,
  ): ShowcaseNoteEditorResult {
    return {
      closeNoteEditor: closeNoteEditorFor.bind(undefined, context),
      editingNote,
      guardNoteEditorExit: guardNoteEditorExitFor.bind(undefined, context),
      handleNoteEditorDirtyChange: setNoteEditorDirty.bind(undefined, context),
      handleNoteSaved: handleNoteSavedFor.bind(undefined, context),
      noteEditorOverlayRef: context.noteEditorOverlayReference,
      openNoteEditor: openNoteEditorFor.bind(undefined, context),
    };
  },
  useShowcaseNoteEditorModel = function useShowcaseNoteEditorModel(
    options: UseShowcaseNoteEditorOptions,
  ): ShowcaseNoteEditorResult {
    const location = useLocation(),
      navigate = useNavigate(),
      references = useNoteEditorReferences(),
      editingNoteId = parseNoteEditorHash(location.hash),
      editingNote = resolveEditingNote(editingNoteId, options.nodes),
      context: NoteEditorContext = {
        ...options,
        ...references,
        location,
        navigate,
      };
    useNoteEditorReturnFocusEffect(context, editingNote);
    useNoteEditorStaleHashEffect(context, editingNote, editingNoteId);
    useNoteEditorKeyboardEffect(context, editingNote);
    return buildNoteEditorResult(context, editingNote);
  },
  showcaseNoteEditorModelModule = {
    useShowcaseNoteEditorModel,
  };

export default showcaseNoteEditorModelModule;
