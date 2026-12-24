import allNotesRouteModel from "./all-notes-route-model";
import { useNavigate } from "react-router-dom";

interface AllNotesRouteSlideshowOptions {
  readonly allNotesUrl: (hash?: string) => {
    readonly hash: string;
    readonly pathname: string;
    readonly search: string;
  };
  readonly hash: string;
  readonly previewKinds: readonly string[];
}
interface SlideshowNavigationActions {
  readonly handleChangeSlideshowIndex: (
    updater: number | ((current: number) => number),
    visibleNotes: readonly { readonly id: number }[],
  ) => void;
  readonly handleClosePreview: (noteId: number) => void;
  readonly handleCloseSlideshow: () => void;
  readonly handleOpenPreview: (noteId: number, kind: string) => void;
  readonly jumpPreview: (
    edge: "start" | "end",
    visibleNotes: readonly { readonly id: number }[],
  ) => boolean;
  readonly jumpToPreview: (
    position: number,
    visibleNotes: readonly { readonly id: number }[],
  ) => void;
  readonly movePreview: (
    offset: number,
    visibleNotes: readonly { readonly id: number }[],
  ) => void;
  readonly openSlideshow: (noteId: number) => void;
}
interface AllNotesRouteSlideshow extends SlideshowNavigationActions {
  readonly previewKind: string | undefined;
  readonly slideshowActive: boolean;
  readonly slideshowNoteId: number | undefined;
}
interface SlideshowNavigationContext {
  readonly allNotesUrl: (hash?: string) => {
    readonly hash: string;
    readonly pathname: string;
    readonly search: string;
  };
  readonly isSlideshowActive: boolean;
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly previewKind: string | undefined;
  readonly previewKinds: readonly string[];
  readonly slideshowNoteId: number | undefined;
}
interface PreviewJumpResult {
  readonly kind: string | undefined;
  readonly note: { readonly id: number };
}
type PreviewMoveTarget = NonNullable<ReturnType<typeof previewMoveTarget>>;
const {
    boundedSlideshowIndex,
    edgeNoteIndex,
    edgePreviewKind,
    findSlideshowIndex,
    parseSlideshowHash,
    previewMoveTarget,
  } = allNotesRouteModel,
  nextSlideshowNote = function nextSlideshowNote(
    updater: number | ((current: number) => number),
    visibleNotes: readonly { readonly id: number }[],
    slideshowIndex: number,
  ): { readonly id: number } | undefined {
    const boundedIndex = boundedSlideshowIndex(
      updater,
      slideshowIndex,
      visibleNotes.length,
    );
    return visibleNotes.at(boundedIndex);
  },
  canMovePreview = function canMovePreview(
    context: SlideshowNavigationContext,
    visibleNotes: readonly { readonly id: number }[],
  ): boolean {
    return (
      context.isSlideshowActive &&
      visibleNotes.length > 0 &&
      context.previewKind !== undefined &&
      context.previewKind !== ""
    );
  },
  previewUrlFor = function previewUrlFor(
    context: SlideshowNavigationContext,
    visibleNotes: readonly { readonly id: number }[],
    target: PreviewMoveTarget,
  ): ReturnType<AllNotesRouteSlideshowOptions["allNotesUrl"]> {
    return context.allNotesUrl(
      `#slideshow/${visibleNotes[target.noteIndex].id}/preview/${context.previewKinds[target.itemIndex]}`,
    );
  },
  navigatePreviewTarget = function navigatePreviewTarget(
    context: SlideshowNavigationContext,
    visibleNotes: readonly { readonly id: number }[],
    target: PreviewMoveTarget | undefined,
  ): void {
    if (!target) {
      return;
    }
    void context.navigate(previewUrlFor(context, visibleNotes, target), {
      replace: true,
    });
  },
  showSlideshow = function showSlideshow(
    context: SlideshowNavigationContext,
    noteId: number,
  ): void {
    void context.navigate(context.allNotesUrl(`#slideshow/${noteId}`));
  },
  hideSlideshow = function hideSlideshow(
    context: SlideshowNavigationContext,
  ): void {
    void context.navigate(context.allNotesUrl(), { replace: true });
  },
  showPreview = function showPreview(
    context: SlideshowNavigationContext,
    noteId: number,
    kind: string,
  ): void {
    void context.navigate(
      context.allNotesUrl(`#slideshow/${noteId}/preview/${kind}`),
    );
  },
  hidePreview = function hidePreview(
    context: SlideshowNavigationContext,
    noteId: number,
  ): void {
    void context.navigate(context.allNotesUrl(`#slideshow/${noteId}`), {
      replace: true,
    });
  },
  navigateSlideshowNote = function navigateSlideshowNote(
    context: SlideshowNavigationContext,
    noteId: number,
  ): void {
    void context.navigate(context.allNotesUrl(`#slideshow/${noteId}`), {
      replace: true,
    });
  },
  changeIndex = function changeIndex(
    context: SlideshowNavigationContext,
    updater: number | ((current: number) => number),
    visibleNotes: readonly { readonly id: number }[],
  ): void {
    const slideshowIndex = findSlideshowIndex(
      visibleNotes,
      context.slideshowNoteId,
    );
    if (visibleNotes.length === 0 || slideshowIndex < 0) {
      return;
    }
    {
      const nextNote = nextSlideshowNote(updater, visibleNotes, slideshowIndex);
      if (nextNote) {
        navigateSlideshowNote(context, nextNote.id);
      }
    }
  },
  movePreviewTarget = function movePreviewTarget(
    context: SlideshowNavigationContext,
    offset: number,
    visibleNotes: readonly { readonly id: number }[],
  ): PreviewMoveTarget | undefined {
    if (!canMovePreview(context, visibleNotes)) {
      return undefined;
    }
    return previewMoveTarget({
      offset,
      previewKind: context.previewKind ?? "",
      previewKinds: context.previewKinds,
      slideshowIndex: findSlideshowIndex(visibleNotes, context.slideshowNoteId),
      visibleNotes,
    });
  },
  movePreviewTo = function movePreviewTo(
    context: SlideshowNavigationContext,
    offset: number,
    visibleNotes: readonly { readonly id: number }[],
  ): void {
    const target = movePreviewTarget(context, offset, visibleNotes);
    navigatePreviewTarget(context, visibleNotes, target);
  },
  previewJumpNote = function previewJumpNote(
    visibleNotes: readonly { readonly id: number }[],
    position: number,
    previewKinds: readonly string[],
  ): PreviewJumpResult | undefined {
    const perNote = previewKinds.length,
      target = Math.min(Math.max(position, 1), visibleNotes.length * perNote),
      nextNote = visibleNotes.at(Math.floor((target - 1) / perNote));
    if (!nextNote) {
      return undefined;
    }
    return { kind: previewKinds[(target - 1) % perNote], note: nextNote };
  },
  jumpPreviewTo = function jumpPreviewTo(
    context: SlideshowNavigationContext,
    position: number,
    visibleNotes: readonly { readonly id: number }[],
  ): void {
    if (!canMovePreview(context, visibleNotes)) {
      return;
    }
    const next = previewJumpNote(visibleNotes, position, context.previewKinds);
    if (next) {
      void context.navigate(
        context.allNotesUrl(`#slideshow/${next.note.id}/preview/${next.kind}`),
        { replace: true },
      );
    }
  },
  previewEdgeTarget = function previewEdgeTarget(
    context: SlideshowNavigationContext,
    edge: "start" | "end",
    visibleNotes: readonly { readonly id: number }[],
  ): PreviewJumpResult | undefined {
    const nextNote = visibleNotes.at(edgeNoteIndex(edge, visibleNotes)),
      nextKind = edgePreviewKind(edge, context.previewKinds);
    if (
      !nextNote ||
      (nextNote.id === context.slideshowNoteId &&
        nextKind === context.previewKind)
    ) {
      return undefined;
    }
    return { kind: nextKind, note: nextNote };
  },
  doesJumpEdge = function doesJumpEdge(
    context: SlideshowNavigationContext,
    edge: "start" | "end",
    visibleNotes: readonly { readonly id: number }[],
  ): boolean {
    if (!canMovePreview(context, visibleNotes)) {
      return false;
    }
    const next = previewEdgeTarget(context, edge, visibleNotes);
    if (!next) {
      return false;
    }
    void context.navigate(
      context.allNotesUrl(`#slideshow/${next.note.id}/preview/${next.kind}`),
      { replace: true },
    );
    return true;
  },
  createSlideshowNavigationActions = function createSlideshowNavigationActions(
    context: SlideshowNavigationContext,
  ): SlideshowNavigationActions {
    return {
      handleChangeSlideshowIndex: changeIndex.bind(undefined, context),
      handleClosePreview: hidePreview.bind(undefined, context),
      handleCloseSlideshow: hideSlideshow.bind(undefined, context),
      handleOpenPreview: showPreview.bind(undefined, context),
      jumpPreview: doesJumpEdge.bind(undefined, context),
      jumpToPreview: jumpPreviewTo.bind(undefined, context),
      movePreview: movePreviewTo.bind(undefined, context),
      openSlideshow: showSlideshow.bind(undefined, context),
    };
  },
  makeSlideshowNavigationContext = function makeSlideshowNavigationContext(
    options: AllNotesRouteSlideshowOptions,
    slideshowRoute:
      | Readonly<NonNullable<ReturnType<typeof parseSlideshowHash>>>
      | undefined,
    navigate: ReturnType<typeof useNavigate>,
  ): SlideshowNavigationContext {
    return {
      allNotesUrl: options.allNotesUrl,
      isSlideshowActive: slideshowRoute?.noteId !== undefined,
      navigate,
      previewKind: slideshowRoute?.previewKind ?? undefined,
      previewKinds: options.previewKinds,
      slideshowNoteId: slideshowRoute?.noteId ?? undefined,
    };
  },
  useAllNotesRouteSlideshow = function useAllNotesRouteSlideshow(
    options: AllNotesRouteSlideshowOptions,
  ): AllNotesRouteSlideshow {
    const navigate = useNavigate(),
      slideshowRoute = parseSlideshowHash(options.hash),
      context = makeSlideshowNavigationContext(
        options,
        slideshowRoute,
        navigate,
      ),
      actions = createSlideshowNavigationActions(context);
    return {
      ...actions,
      previewKind: context.previewKind,
      slideshowActive: context.isSlideshowActive,
      slideshowNoteId: context.slideshowNoteId,
    };
  };
export default useAllNotesRouteSlideshow;
