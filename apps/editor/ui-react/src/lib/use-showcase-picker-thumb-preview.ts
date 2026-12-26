"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import showcasePickerListHelpersModule from "./showcase-picker-list-helpers";

interface ThumbPreview {
  readonly noteId: number;
  readonly offsetY: number;
}

interface UseShowcasePickerThumbPreviewOptions {
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

type SetThumbPreview = Dispatch<SetStateAction<ThumbPreview | undefined>>;

interface ThumbPreviewResult {
  readonly hideThumbPreview: (noteId: number) => void;
  readonly registerThumbElement: (
    noteId: number,
    element?: LockedHTMLElement | null,
  ) => void;
  readonly showThumbPreview: (noteId: number) => void;
  readonly thumbPreview: ThumbPreview | undefined;
}

interface ThumbElementsMap {
  readonly delete: (noteId: number) => boolean;
  readonly get: (noteId: number) => LockedHTMLElement | undefined;
  readonly set: (noteId: number, element: LockedHTMLElement) => unknown;
}

interface ThumbPreviewState {
  readonly setThumbPreview: SetThumbPreview;
  readonly thumbElementsReference: LockedReferenceObject<ThumbElementsMap>;
  readonly thumbPreview: ThumbPreview | undefined;
}

interface ThumbPreviewContext {
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly setThumbPreview: SetThumbPreview;
  readonly thumbElementsReference: LockedReferenceObject<ThumbElementsMap>;
}

interface ThumbPreviewActions {
  readonly hideThumbPreview: (noteId: number) => void;
  readonly registerThumbElement: (
    noteId: number,
    element?: LockedHTMLElement | null,
  ) => void;
  readonly showThumbPreview: (noteId: number) => void;
}

// The thumbnail preview bubble: position, visibility, and the element
// Registry that keeps it clamped inside the scrolling list viewport.
const { PREVIEW_MARGIN, observePreviewResize } =
    showcasePickerListHelpersModule,
  useThumbPreviewState = function useThumbPreviewState(): ThumbPreviewState {
    const [thumbPreview, setThumbPreview] = useState<
        ThumbPreview | undefined
      >(),
      thumbElementsReference = useRef<Map<number, LockedHTMLElement>>(
        new Map(),
      );
    return { setThumbPreview, thumbElementsReference, thumbPreview };
  },
  showThumbPreviewFor = function showThumbPreviewFor(
    context: ThumbPreviewContext,
    noteId: number,
  ): void {
    context.setThumbPreview({ noteId, offsetY: 0 });
  },
  hideThumbPreviewFor = function hideThumbPreviewFor(
    context: ThumbPreviewContext,
    noteId: number,
  ): void {
    context.setThumbPreview(
      (current: ThumbPreview | undefined): ThumbPreview | undefined => {
        if (current?.noteId === noteId) {
          return undefined;
        }
        return current;
      },
    );
  },
  registerThumbElementFor = function registerThumbElementFor(
    context: ThumbPreviewContext,
    noteId: number,
    element?: LockedHTMLElement | null,
  ): void {
    if (!element) {
      context.thumbElementsReference.current.delete(noteId);
      return;
    }
    context.thumbElementsReference.current.set(noteId, element);
  },
  createThumbPreviewActions = function createThumbPreviewActions(
    context: ThumbPreviewContext,
  ): ThumbPreviewActions {
    return {
      hideThumbPreview: hideThumbPreviewFor.bind(undefined, context),
      registerThumbElement: registerThumbElementFor.bind(undefined, context),
      showThumbPreview: showThumbPreviewFor.bind(undefined, context),
    };
  },
  computeThumbPreviewOffset = function computeThumbPreviewOffset(
    shellElement: LockedHTMLDivElement,
    thumbElement: LockedHTMLElement,
  ): number {
    const shellBounds = shellElement.getBoundingClientRect(),
      thumbBounds = thumbElement.getBoundingClientRect(),
      previewHeight = 186,
      desiredTop = thumbBounds.top + thumbBounds.height / 2 - previewHeight / 2,
      minTop = shellBounds.top + PREVIEW_MARGIN,
      maxTop = shellBounds.bottom - previewHeight - PREVIEW_MARGIN,
      clampedTop = Math.min(Math.max(desiredTop, minTop), maxTop);
    return Math.round(clampedTop - desiredTop);
  },
  applyThumbPreviewOffset = function applyThumbPreviewOffset(
    context: ThumbPreviewContext,
    preview: ThumbPreview,
    offsetY: number,
  ): void {
    context.setThumbPreview((current) => {
      if (current && current.noteId === preview.noteId) {
        if (current.offsetY === offsetY) {
          return current;
        }
        return { ...current, offsetY };
      }
      return current;
    });
  },
  updateThumbPreviewPosition = function updateThumbPreviewPosition(
    context: ThumbPreviewContext,
    preview: ThumbPreview,
  ): void {
    const shellElement = context.listRef.current,
      thumbElement = context.thumbElementsReference.current.get(preview.noteId);
    if (!shellElement || !thumbElement) {
      context.setThumbPreview(undefined);
      return;
    }
    {
      const offsetY = computeThumbPreviewOffset(shellElement, thumbElement);
      applyThumbPreviewOffset(context, preview, offsetY);
    }
  },
  // Keep the preview bubble inside the scrolling list: measure the hovered
  // Thumbnail against the list viewport and shift the bubble so it never
  // Bleeds past the top or bottom edge. Re-clamps on scroll and resize, and
  // Drops the preview when its row scrolls out of the virtual window.
  observeThumbPreview = function observeThumbPreview(
    context: ThumbPreviewContext,
    preview: ThumbPreview,
  ): () => void {
    const shell = context.listRef.current,
      updatePreviewPosition = function updatePreviewPosition(): void {
        updateThumbPreviewPosition(context, preview);
      },
      resizeObserver = observePreviewResize(shell, updatePreviewPosition);
    updatePreviewPosition();
    shell?.addEventListener("scroll", updatePreviewPosition, {
      passive: true,
    });
    return (): void => {
      shell?.removeEventListener("scroll", updatePreviewPosition);
      resizeObserver?.disconnect();
    };
  },
  useThumbPreviewPositionEffect = function useThumbPreviewPositionEffect(
    context: ThumbPreviewContext,
    thumbPreview: ThumbPreview | undefined,
  ): void {
    const { listRef, setThumbPreview, thumbElementsReference } = context;
    useEffect((): undefined | (() => void) => {
      if (!thumbPreview) {
        return undefined;
      }
      return observeThumbPreview(
        { listRef, setThumbPreview, thumbElementsReference },
        thumbPreview,
      );
    }, [listRef, setThumbPreview, thumbElementsReference, thumbPreview]);
  },
  buildThumbPreviewResult = function buildThumbPreviewResult(
    state: ThumbPreviewState,
    actions: ThumbPreviewActions,
  ): ThumbPreviewResult {
    return {
      hideThumbPreview: actions.hideThumbPreview,
      registerThumbElement: actions.registerThumbElement,
      showThumbPreview: actions.showThumbPreview,
      thumbPreview: state.thumbPreview,
    };
  },
  useShowcasePickerThumbPreview = function useShowcasePickerThumbPreview({
    listRef,
  }: UseShowcasePickerThumbPreviewOptions): ThumbPreviewResult {
    const state = useThumbPreviewState(),
      context: ThumbPreviewContext = {
        listRef,
        setThumbPreview: state.setThumbPreview,
        thumbElementsReference: state.thumbElementsReference,
      },
      actions = createThumbPreviewActions(context);
    useThumbPreviewPositionEffect(context, state.thumbPreview);
    return buildThumbPreviewResult(state, actions);
  };

export default useShowcasePickerThumbPreview;
