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
  createOpenSlideshow = function createOpenSlideshow(
    context: SlideshowActionContext,
  ): (startId?: number) => void {
    return (startId?: number): void => {
      context.options.setActiveNoteId(undefined);
      const noteId = startId ?? undefined;

      if (noteId === undefined || noteId === 0) {
        return;
      }

      context.navigation.navigateToTableRoute(
        context.navigation.slideshowRoute(noteId),
      );
    };
  },
  createCloseSlideshow = function createCloseSlideshow(
    context: SlideshowActionContext,
  ): () => void {
    return (): void => {
      const { currentRoute } = context.options;
      Reflect.set(
        context.options.focusRestoreNoteIdRef,
        "current",
        currentRoute.noteId,
      );
      context.options.setActiveNoteId(currentRoute.noteId);
      context.options.resetColumnScroll();
      context.navigation.navigateToTableRoute(emptyTableRoute(), {
        replace: true,
      });
    };
  },
  createOpenCloseActions = function createOpenCloseActions(
    context: SlideshowActionContext,
  ): Pick<SlideshowActions, "closeSlideshow" | "openSlideshow"> {
    return {
      closeSlideshow: createCloseSlideshow(context),
      openSlideshow: createOpenSlideshow(context),
    };
  },
  nextSlideshowNoteTarget = function nextSlideshowNoteTarget(
    context: SlideshowActionContext,
    updater: number | ((currentIndex: number) => number),
  ): ReturnType<typeof resolveNextSlideshowNote> {
    if (
      context.view.slideshowNotes.length === 0 ||
      !context.view.slideshowRouteActive
    ) {
      return undefined;
    }

    return resolveNextSlideshowNote(
      context.view.slideshowNotes,
      context.options.currentRoute,
      updater,
    );
  },
  createChangeSlideshowIndex = function createChangeSlideshowIndex(
    context: SlideshowActionContext,
  ): (updater: number | ((currentIndex: number) => number)) => void {
    return (updater: number | ((currentIndex: number) => number)): void => {
      const nextNote = nextSlideshowNoteTarget(context, updater);

      if (!nextNote) {
        return;
      }

      context.navigation.navigateToTableRoute(
        context.navigation.slideshowRoute(nextNote.id),
      );
    };
  },
  createOpenPreview = function createOpenPreview(
    context: SlideshowActionContext,
  ): (noteId: number, previewKind: string) => void {
    return (noteId: number, previewKind: string): void => {
      if (!validPreviewKinds.has(previewKind)) {
        return;
      }

      context.navigation.navigateToTableRoute(
        context.navigation.slideshowRoute(noteId, { previewKind }),
      );
    };
  },
  createClosePreview = function createClosePreview(
    context: SlideshowActionContext,
  ): (noteId: number) => void {
    return (noteId: number): void => {
      context.navigation.navigateToTableRoute(
        context.navigation.slideshowRoute(noteId),
        { replace: true },
      );
    };
  },
  navigateToPreviewTarget = function navigateToPreviewTarget(
    context: SlideshowActionContext,
    target: {
      readonly noteId: number;
      readonly previewKind: string | undefined;
    },
  ): void {
    context.navigation.navigateToTableRoute(
      context.navigation.slideshowRoute(target.noteId, {
        previewKind: target.previewKind,
      }),
    );
  },
  createMovePreview = function createMovePreview(
    context: SlideshowActionContext,
  ): (offset: number) => void {
    return (offset: number): void => {
      const target = resolveMovedPreview(
        context.options.currentRoute,
        context.view.slideshowNotes,
        offset,
      );

      if (!target) {
        return;
      }

      navigateToPreviewTarget(context, target);
    };
  },
  createJumpToPreview = function createJumpToPreview(
    context: SlideshowActionContext,
  ): (position: number) => void {
    return (position: number): void => {
      const target = resolveJumpPreview({
        currentRoute: context.options.currentRoute,
        position,
        slideshowNotes: context.view.slideshowNotes,
      });

      if (!target) {
        return;
      }

      navigateToPreviewTarget(context, target);
    };
  },
  createJumpPreview = function createJumpPreview(
    context: SlideshowActionContext,
  ): (edge: "start" | "end") => boolean {
    return (edge: "start" | "end"): boolean => {
      const target = resolveJumpPreviewEdge({
        currentRoute: context.options.currentRoute,
        edge,
        slideshowNotes: context.view.slideshowNotes,
      });

      if (!target) {
        return false;
      }

      navigateToPreviewTarget(context, target);
      return true;
    };
  },
  createPreviewActions = function createPreviewActions(
    context: SlideshowActionContext,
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
      changeSlideshowIndex: createChangeSlideshowIndex(context),
      closePreview: createClosePreview(context),
      jumpPreview: createJumpPreview(context),
      jumpToPreview: createJumpToPreview(context),
      movePreview: createMovePreview(context),
      openPreview: createOpenPreview(context),
    };
  },
  createActions = function createActions(
    context: SlideshowActionContext,
  ): SlideshowActions {
    return {
      ...createOpenCloseActions(context),
      ...createPreviewActions(context),
    };
  },
  useTableSlideshowActionsHelpers = {
    createActions,
  };

export default useTableSlideshowActionsHelpers;
