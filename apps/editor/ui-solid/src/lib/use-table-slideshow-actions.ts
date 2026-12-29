/* oxlint-disable typescript/prefer-readonly-parameter-types -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import tableRouteModule, {
  type TableRoute,
  type TableRouteInput,
} from "./table-route";
import type DomainTypes from "../types/domain";
import type { UseTableSlideshowOptions } from "./table-slideshow-view";
import tableSlideshowPreviewModule from "./table-slideshow-preview";

interface SlideshowView {
  readonly slideshowNotes: readonly DomainTypes.Note[];
  readonly slideshowRouteActive: boolean;
}

type SlideshowRouteBuilder = (
  noteId: number | undefined,
  overrides?: Readonly<Partial<TableRoute>>,
) => TableRouteInput;

type NavigateToTableRoute = (
  nextRoute: TableRouteInput,
  options?: { readonly replace?: boolean },
) => void;

interface SlideshowNavigation {
  readonly navigateToTableRoute: NavigateToTableRoute;
  readonly slideshowRoute: SlideshowRouteBuilder;
}

interface SlideshowActions {
  readonly changeSlideshowIndex: (
    updater: number | ((currentIndex: number) => number),
  ) => void;
  readonly closePreview: (noteId: number) => void;
  readonly closeSlideshow: () => void;
  readonly jumpPreview: (edge: "start" | "end") => boolean;
  readonly jumpToPreview: (position: number) => void;
  readonly movePreview: (offset: number) => void;
  readonly openPreview: (noteId: number, previewKind: string) => void;
  readonly openSlideshow: (startId?: number) => void;
}

interface SlideshowActionContext {
  readonly navigation: SlideshowNavigation;
  readonly options: UseTableSlideshowOptions;
  readonly view: SlideshowView;
}

const { emptyTableRoute, validPreviewKinds } = tableRouteModule,
  {
    resolveJumpPreview,
    resolveJumpPreviewEdge,
    resolveMovedPreview,
    resolveNextSlideshowNote,
  } = tableSlideshowPreviewModule,
  createOpenSlideshowSolid = function createOpenSlideshowSolid(
    contextSolid: SlideshowActionContext,
  ): (startId?: number) => void {
    return (startIdSolid?: number): void => {
      contextSolid.options.setActiveNoteId(undefined);
      const noteIdSolid = startIdSolid ?? undefined;

      if (noteIdSolid === undefined || noteIdSolid === 0) {
        return;
      }

      contextSolid.navigation.navigateToTableRoute(
        contextSolid.navigation.slideshowRoute(noteIdSolid),
      );
    };
  },
  createCloseSlideshowSolid = function createCloseSlideshowSolid(
    contextSolid: SlideshowActionContext,
  ): () => void {
    return (): void => {
      const { currentRoute } = contextSolid.options;
      Reflect.set(
        contextSolid.options.focusRestoreNoteIdRef,
        "current",
        currentRoute.noteId,
      );
      contextSolid.options.setActiveNoteId(currentRoute.noteId);
      contextSolid.options.resetColumnScroll();
      contextSolid.navigation.navigateToTableRoute(emptyTableRoute(), {
        replace: true,
      });
    };
  },
  createOpenCloseActionsSolid = function createOpenCloseActionsSolid(
    contextSolid: SlideshowActionContext,
  ): Pick<SlideshowActions, "closeSlideshow" | "openSlideshow"> {
    return {
      closeSlideshow: createCloseSlideshowSolid(contextSolid),
      openSlideshow: createOpenSlideshowSolid(contextSolid),
    };
  },
  nextSlideshowNoteTargetSolid = function nextSlideshowNoteTargetSolid(
    contextSolid: SlideshowActionContext,
    updaterSolid: number | ((currentIndex: number) => number),
  ): ReturnType<typeof resolveNextSlideshowNote> {
    if (
      contextSolid.view.slideshowNotes.length === 0 ||
      !contextSolid.view.slideshowRouteActive
    ) {
      return undefined;
    }

    return resolveNextSlideshowNote(
      contextSolid.view.slideshowNotes,
      contextSolid.options.currentRoute,
      updaterSolid,
    );
  },
  createChangeSlideshowIndexSolid = function createChangeSlideshowIndexSolid(
    contextSolid: SlideshowActionContext,
  ): (updater: number | ((currentIndex: number) => number)) => void {
    return (
      updaterSolid: number | ((currentIndex: number) => number),
    ): void => {
      const nextNoteSolid = nextSlideshowNoteTargetSolid(
        contextSolid,
        updaterSolid,
      );

      if (!nextNoteSolid) {
        return;
      }

      contextSolid.navigation.navigateToTableRoute(
        contextSolid.navigation.slideshowRoute(nextNoteSolid.id),
      );
    };
  },
  createOpenPreviewSolid = function createOpenPreviewSolid(
    contextSolid: SlideshowActionContext,
  ): (noteId: number, previewKind: string) => void {
    return (noteIdSolid: number, previewKindSolid: string): void => {
      if (!validPreviewKinds.has(previewKindSolid)) {
        return;
      }

      contextSolid.navigation.navigateToTableRoute(
        contextSolid.navigation.slideshowRoute(noteIdSolid, {
          previewKind: previewKindSolid,
        }),
      );
    };
  },
  createClosePreviewSolid = function createClosePreviewSolid(
    contextSolid: SlideshowActionContext,
  ): (noteId: number) => void {
    return (noteIdSolid: number): void => {
      contextSolid.navigation.navigateToTableRoute(
        contextSolid.navigation.slideshowRoute(noteIdSolid),
        { replace: true },
      );
    };
  },
  navigateToPreviewTargetSolid = function navigateToPreviewTargetSolid(
    contextSolid: SlideshowActionContext,
    targetSolid: {
      readonly noteId: number;
      readonly previewKind: string | undefined;
    },
  ): void {
    contextSolid.navigation.navigateToTableRoute(
      contextSolid.navigation.slideshowRoute(targetSolid.noteId, {
        previewKind: targetSolid.previewKind,
      }),
    );
  },
  createMovePreviewSolid = function createMovePreviewSolid(
    contextSolid: SlideshowActionContext,
  ): (offset: number) => void {
    return (offsetSolid: number): void => {
      const targetSolid = resolveMovedPreview(
        contextSolid.options.currentRoute,
        contextSolid.view.slideshowNotes,
        offsetSolid,
      );

      if (!targetSolid) {
        return;
      }

      navigateToPreviewTargetSolid(contextSolid, targetSolid);
    };
  },
  createJumpToPreviewSolid = function createJumpToPreviewSolid(
    contextSolid: SlideshowActionContext,
  ): (position: number) => void {
    return (positionSolid: number): void => {
      const targetSolid = resolveJumpPreview({
        currentRoute: contextSolid.options.currentRoute,
        position: positionSolid,
        slideshowNotes: contextSolid.view.slideshowNotes,
      });

      if (!targetSolid) {
        return;
      }

      navigateToPreviewTargetSolid(contextSolid, targetSolid);
    };
  },
  createJumpPreviewSolid = function createJumpPreviewSolid(
    contextSolid: SlideshowActionContext,
  ): (edge: "start" | "end") => boolean {
    return (edgeSolid: "start" | "end"): boolean => {
      const targetSolid = resolveJumpPreviewEdge({
        currentRoute: contextSolid.options.currentRoute,
        edge: edgeSolid,
        slideshowNotes: contextSolid.view.slideshowNotes,
      });

      if (!targetSolid) {
        return false;
      }

      navigateToPreviewTargetSolid(contextSolid, targetSolid);
      return true;
    };
  },
  createPreviewActionsSolid = function createPreviewActionsSolid(
    contextSolid: SlideshowActionContext,
  ): Pick<
    SlideshowActions,
    | "changeSlideshowIndex"
    | "closePreview"
    | "jumpPreview"
    | "jumpToPreview"
    | "movePreview"
    | "openPreview"
  > {
    return {
      changeSlideshowIndex: createChangeSlideshowIndexSolid(contextSolid),
      closePreview: createClosePreviewSolid(contextSolid),
      jumpPreview: createJumpPreviewSolid(contextSolid),
      jumpToPreview: createJumpToPreviewSolid(contextSolid),
      movePreview: createMovePreviewSolid(contextSolid),
      openPreview: createOpenPreviewSolid(contextSolid),
    };
  },
  createActionsSolid = function createActionsSolid(
    contextSolid: SlideshowActionContext,
  ): SlideshowActions {
    return {
      ...createOpenCloseActionsSolid(contextSolid),
      ...createPreviewActionsSolid(contextSolid),
    };
  },
  useTableSlideshowActionsHelpersSolid = {
    createActions: createActionsSolid,
  };

export default useTableSlideshowActionsHelpersSolid;
