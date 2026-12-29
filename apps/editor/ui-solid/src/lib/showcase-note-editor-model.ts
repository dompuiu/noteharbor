/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/sort-imports, eslint/sort-keys, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn/consistent-function-scoping, unicorn/no-null -- The showcase-note-editor-model module keeps the ported React structure and co-located handlers. */
import { createEffect, createMemo } from "solid-js";
import { type Navigator, useLocation, useNavigate } from "@solidjs/router";
import type DomainTypes from "../types/domain";
import type { EditingNote } from "./showcase-screen";
import type { SaveSuccessResult } from "./note-form";
import type UiTypes from "../types/ui";
import editableElementModule from "./editable-element";
import routesModule from "./routes";
import showcaseNoteEditorActionsModule from "./showcase-note-editor-actions";
import showcaseNoteEditorHelpersModule from "./use-showcase-note-editor-helpers";

type OptionValue<Value> = Value | (() => Value);

interface UseShowcaseNoteEditorOptions {
  readonly nodes: OptionValue<readonly DomainTypes.ShowcaseNode[]>;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly confirmOpen: OptionValue<boolean>;
  readonly confirm: (options: {
    readonly title: string;
    readonly body: string;
    readonly confirmLabel?: string;
    readonly cancelLabel?: string;
  }) => Promise<boolean>;
  readonly showcaseId: OptionValue<number>;
  readonly loading: OptionValue<boolean>;
  readonly loadError: OptionValue<string>;
  readonly onTreeLoaded: (nodes: readonly DomainTypes.ShowcaseNode[]) => void;
  readonly refreshShowcases?: () => Promise<void>;
  readonly toastHost: UiTypes.ToastHandle | undefined;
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
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly confirmOpen: boolean;
  readonly showcaseId: number;
  readonly loading: boolean;
  readonly loadError: string;
  readonly location: NoteEditorLocation;
  readonly navigate: Navigator;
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

const {
    resolveEditingNote: resolveEditingNoteSolid,
    restoreShowcaseCardFocus: restoreShowcaseCardFocusSolid,
  } = showcaseNoteEditorHelpersModule,
  { parseNoteEditorHash: parseNoteEditorHashSolid } = routesModule,
  {
    closeNoteEditorFor: closeNoteEditorForSolid,
    guardNoteEditorExitFor: guardNoteEditorExitForSolid,
    handleNoteSavedFor: handleNoteSavedForSolid,
    openNoteEditorFor: openNoteEditorForSolid,
    setNoteEditorDirty: setNoteEditorDirtySolid,
  } = showcaseNoteEditorActionsModule,
  { isEditableElement: isEditableElementSolid } = editableElementModule,
  readOptionSolid = function readOptionSolid<Value>(
    valueSolid: OptionValue<Value>,
  ): Value {
    if (typeof valueSolid === "function") {
      return (valueSolid as () => Value)();
    }
    return valueSolid;
  },
  readLocationSolid = function readLocationSolid(locationSolid: {
    readonly hash: string;
    readonly pathname: string;
    readonly search: string;
  }): NoteEditorLocation {
    return {
      hash: locationSolid.hash,
      pathname: locationSolid.pathname,
      search: locationSolid.search,
    };
  },
  useNoteEditorReferencesSolid =
    function useNoteEditorReferencesSolid(): NoteEditorReferences {
      return {
        noteEditorDirtyReference: { current: false },
        noteEditorOverlayReference: { current: null },
        noteEditorReturnNodeIdReference: { current: undefined },
      };
    },
  restoreNoteEditorReturnFocusSolid =
    function restoreNoteEditorReturnFocusSolid(
      returnNodeIdReferenceSolid: LockedReferenceObject<number | undefined>,
      sectionReferenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
      editingNoteSolid: EditingNote | undefined,
    ): void {
      if (editingNoteSolid !== undefined) {
        if (returnNodeIdReferenceSolid.current === undefined) {
          Reflect.set(
            returnNodeIdReferenceSolid,
            "current",
            editingNoteSolid.nodeId,
          );
        }
        return;
      }
      const nodeIdSolid = returnNodeIdReferenceSolid.current;
      if (nodeIdSolid === undefined) {
        return;
      }
      Reflect.set(returnNodeIdReferenceSolid, "current", undefined);
      restoreShowcaseCardFocusSolid(sectionReferenceSolid, nodeIdSolid);
    },
  shouldResetStaleEditorHashSolid = function shouldResetStaleEditorHashSolid(
    stateSolid: Readonly<{
      readonly loadError: string;
      readonly loading: boolean;
    }>,
    editingNoteSolid: EditingNote | undefined,
    editingNoteIdSolid: number | undefined,
  ): boolean {
    return (
      !stateSolid.loading &&
      !stateSolid.loadError &&
      editingNoteIdSolid !== undefined &&
      editingNoteSolid === undefined
    );
  },
  navigateToStaleEditorHashSolid = function navigateToStaleEditorHashSolid(
    navigateSolid: Navigator,
    pathnameSolid: string,
    searchSolid: string,
  ): void {
    navigateSolid(`${pathnameSolid}${searchSolid}`, { replace: true });
  },
  doesBlurEditableEditorFieldSolid = function doesBlurEditableEditorFieldSolid(
    overlayReferenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
  ): boolean {
    const activeElementSolid = document.activeElement;
    if (
      activeElementSolid instanceof HTMLElement &&
      isEditableElementSolid(activeElementSolid) &&
      overlayReferenceSolid.current?.contains(activeElementSolid) === true
    ) {
      activeElementSolid.blur();
      return true;
    }
    return false;
  },
  handleEditorEscapeSolid = function handleEditorEscapeSolid(
    contextSolid: NoteEditorContext,
    eventSolid: LockedDOMKeyboardEvent,
  ): void {
    if (
      eventSolid.key !== "Escape" ||
      contextSolid.confirmOpen ||
      doesBlurEditableEditorFieldSolid(contextSolid.noteEditorOverlayReference)
    ) {
      return;
    }
    guardNoteEditorExitForSolid(contextSolid, (): void => {
      closeNoteEditorForSolid(contextSolid);
    });
  },
  buildNoteEditorResultSolid = function buildNoteEditorResultSolid(
    contextSolid: NoteEditorContext,
  ): Omit<ShowcaseNoteEditorResult, "editingNote"> {
    return {
      closeNoteEditor: (): void => {
        closeNoteEditorForSolid(contextSolid);
      },
      guardNoteEditorExit: (actionSolid): void => {
        guardNoteEditorExitForSolid(contextSolid, actionSolid);
      },
      handleNoteEditorDirtyChange: (isDirtySolid): void => {
        setNoteEditorDirtySolid(contextSolid, isDirtySolid);
      },
      handleNoteSaved: async (resultSolid): Promise<void> => {
        await handleNoteSavedForSolid(contextSolid, resultSolid);
      },
      noteEditorOverlayRef: contextSolid.noteEditorOverlayReference,
      openNoteEditor: (noteSolid, nodeIdSolid): void => {
        openNoteEditorForSolid(contextSolid, noteSolid, nodeIdSolid);
      },
    };
  },
  useShowcaseNoteEditorModelSolid = function useShowcaseNoteEditorModelSolid(
    optionsSolid: UseShowcaseNoteEditorOptions,
  ): ShowcaseNoteEditorResult {
    const locationSolid = useLocation(),
      navigateSolid = useNavigate(),
      referencesSolid = useNoteEditorReferencesSolid(),
      editingNoteIdSolid = createMemo((): number | undefined =>
        parseNoteEditorHashSolid(locationSolid.hash),
      ),
      editingNoteSolid = createMemo((): EditingNote | undefined =>
        resolveEditingNoteSolid(
          editingNoteIdSolid(),
          readOptionSolid(optionsSolid.nodes),
        ),
      ),
      contextSolid: NoteEditorContext = {
        get confirm(): NoteEditorContext["confirm"] {
          return optionsSolid.confirm;
        },
        get confirmOpen(): boolean {
          return readOptionSolid(optionsSolid.confirmOpen);
        },
        get loadError(): string {
          return readOptionSolid(optionsSolid.loadError);
        },
        get loading(): boolean {
          return readOptionSolid(optionsSolid.loading);
        },
        get location(): NoteEditorLocation {
          return readLocationSolid(locationSolid);
        },
        get navigate(): Navigator {
          return navigateSolid;
        },
        get nodes(): readonly DomainTypes.ShowcaseNode[] {
          return readOptionSolid(optionsSolid.nodes);
        },
        get onTreeLoaded(): NoteEditorContext["onTreeLoaded"] {
          return optionsSolid.onTreeLoaded;
        },
        get reportActionError(): NoteEditorContext["reportActionError"] {
          return optionsSolid.reportActionError;
        },
        get refreshShowcases(): (() => Promise<void>) | undefined {
          return optionsSolid.refreshShowcases;
        },
        get sectionRef(): NoteEditorContext["sectionRef"] {
          return optionsSolid.sectionRef;
        },
        get showcaseId(): number {
          return readOptionSolid(optionsSolid.showcaseId);
        },
        get toastHost(): UiTypes.ToastHandle | undefined {
          return optionsSolid.toastHost;
        },
        ...referencesSolid,
      },
      resultSolid: ShowcaseNoteEditorResult = {
        ...buildNoteEditorResultSolid(contextSolid),
        get editingNote(): EditingNote | undefined {
          return editingNoteSolid();
        },
      };

    createEffect(
      () => editingNoteSolid(),
      (editingNoteValueSolid): void => {
        restoreNoteEditorReturnFocusSolid(
          contextSolid.noteEditorReturnNodeIdReference,
          contextSolid.sectionRef,
          editingNoteValueSolid,
        );
      },
    );

    createEffect(
      () => {
        const loadingSolid = contextSolid.loading,
          loadErrorSolid = contextSolid.loadError,
          locationValueSolid = contextSolid.location;
        return {
          editingNote: editingNoteSolid(),
          editingNoteId: editingNoteIdSolid(),
          hash: locationValueSolid.hash,
          loadError: loadErrorSolid,
          loading: loadingSolid,
          pathname: locationValueSolid.pathname,
          search: locationValueSolid.search,
        };
      },
      (stateSolid): void => {
        if (
          !shouldResetStaleEditorHashSolid(
            stateSolid,
            stateSolid.editingNote,
            stateSolid.editingNoteId,
          )
        ) {
          return;
        }
        navigateToStaleEditorHashSolid(
          contextSolid.navigate,
          stateSolid.pathname,
          stateSolid.search,
        );
      },
    );

    createEffect(
      () => editingNoteSolid() !== undefined,
      (isEditingSolid): (() => void) => {
        if (!isEditingSolid) {
          return (): void => {
            return;
          };
        }
        const handleEditorKeyDownSolid = function handleEditorKeyDownSolid(
          eventSolid: KeyboardEvent,
        ): void {
          handleEditorEscapeSolid(contextSolid, eventSolid);
        };
        addEventListener("keydown", handleEditorKeyDownSolid);
        return (): void => {
          removeEventListener("keydown", handleEditorKeyDownSolid);
        };
      },
    );

    return resultSolid;
  };

export default useShowcaseNoteEditorModelSolid;
