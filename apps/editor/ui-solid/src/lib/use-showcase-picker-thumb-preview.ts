/* oxlint-disable eslint/max-lines-per-function, eslint/max-params, eslint/sort-keys, typescript/prefer-readonly-parameter-types, unicorn-js/name-replacements, unicorn/no-useless-undefined -- The use-showcase-picker-thumb-preview module keeps the ported React structure and co-located handlers. */
import { type Setter, createEffect, createSignal } from "solid-js";
import showcasePickerListHelpersModule from "./showcase-picker-list-helpers";

interface ThumbPreview {
  readonly noteId: number;
  readonly offsetY: number;
}

interface UseShowcasePickerThumbPreviewOptions {
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

type SetThumbPreview = Setter<ThumbPreview | undefined>;

interface ThumbPreviewResult {
  readonly hideThumbPreview: (noteIdSolid: number) => void;
  readonly registerThumbElement: (
    noteIdSolid: number,
    elementSolid?: LockedHTMLElement | null,
  ) => void;
  readonly showThumbPreview: (noteIdSolid: number) => void;
  readonly thumbPreview: ThumbPreview | undefined;
}

interface ThumbElementsMap {
  readonly delete: (noteIdSolid: number) => boolean;
  readonly get: (noteIdSolid: number) => LockedHTMLElement | undefined;
  readonly set: (
    noteIdSolid: number,
    elementSolid: LockedHTMLElement,
  ) => unknown;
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

// The thumbnail preview bubble: position, visibility, and the element
// Registry that keeps it clamped inside the scrolling list viewport.
const {
    PREVIEW_MARGIN: PREVIEW_MARGINSolid,
    observePreviewResize: observePreviewResizeSolid,
  } = showcasePickerListHelpersModule,
  showThumbPreviewForSolid = function showThumbPreviewForSolid(
    contextSolid: ThumbPreviewContext,
    noteIdSolid: number,
  ): void {
    contextSolid.setThumbPreview({ noteId: noteIdSolid, offsetY: 0 });
  },
  hideThumbPreviewForSolid = function hideThumbPreviewForSolid(
    contextSolid: ThumbPreviewContext,
    noteIdSolid: number,
  ): void {
    contextSolid.setThumbPreview(
      (currentSolid: ThumbPreview | undefined): ThumbPreview | undefined => {
        if (currentSolid?.noteId === noteIdSolid) {
          return undefined;
        }
        return currentSolid;
      },
    );
  },
  registerThumbElementForSolid = function registerThumbElementForSolid(
    contextSolid: ThumbPreviewContext,
    noteIdSolid: number,
    elementSolid?: LockedHTMLElement | null,
  ): void {
    if (!elementSolid) {
      contextSolid.thumbElementsReference.current.delete(noteIdSolid);
      return;
    }
    contextSolid.thumbElementsReference.current.set(noteIdSolid, elementSolid);
  },
  computeThumbPreviewOffsetSolid = function computeThumbPreviewOffsetSolid(
    shellElementSolid: LockedHTMLDivElement,
    thumbElementSolid: LockedHTMLElement,
  ): number {
    const shellBoundsSolid = shellElementSolid.getBoundingClientRect(),
      thumbBoundsSolid = thumbElementSolid.getBoundingClientRect(),
      previewHeightSolid = 186,
      desiredTopSolid =
        thumbBoundsSolid.top +
        thumbBoundsSolid.height / 2 -
        previewHeightSolid / 2,
      minTopSolid = shellBoundsSolid.top + PREVIEW_MARGINSolid,
      maxTopSolid =
        shellBoundsSolid.bottom - previewHeightSolid - PREVIEW_MARGINSolid,
      clampedTopSolid = Math.min(
        Math.max(desiredTopSolid, minTopSolid),
        maxTopSolid,
      );
    return Math.round(clampedTopSolid - desiredTopSolid);
  },
  applyThumbPreviewOffsetSolid = function applyThumbPreviewOffsetSolid(
    contextSolid: ThumbPreviewContext,
    previewSolid: ThumbPreview,
    offsetYSolid: number,
  ): void {
    contextSolid.setThumbPreview((currentSolid) => {
      if (currentSolid && currentSolid.noteId === previewSolid.noteId) {
        if (currentSolid.offsetY === offsetYSolid) {
          return currentSolid;
        }
        return { ...currentSolid, offsetY: offsetYSolid };
      }
      return currentSolid;
    });
  },
  updateThumbPreviewPositionSolid = function updateThumbPreviewPositionSolid(
    contextSolid: ThumbPreviewContext,
    previewSolid: ThumbPreview,
  ): void {
    const shellElementSolid = contextSolid.listRef.current,
      thumbElementSolid = contextSolid.thumbElementsReference.current.get(
        previewSolid.noteId,
      );
    if (!shellElementSolid || !thumbElementSolid) {
      contextSolid.setThumbPreview(undefined);
      return;
    }
    {
      const offsetYSolid = computeThumbPreviewOffsetSolid(
        shellElementSolid,
        thumbElementSolid,
      );
      applyThumbPreviewOffsetSolid(contextSolid, previewSolid, offsetYSolid);
    }
  },
  // Keep the preview bubble inside the scrolling list: measure the hovered
  // Thumbnail against the list viewport and shift the bubble so it never
  // Bleeds past the top or bottom edge. Re-clamps on scroll and resize, and
  // Drops the preview when its row scrolls out of the virtual window.
  observeThumbPreviewSolid = function observeThumbPreviewSolid(
    contextSolid: ThumbPreviewContext,
    previewSolid: ThumbPreview,
  ): () => void {
    const shellSolid = contextSolid.listRef.current,
      updatePreviewPositionSolid = function updatePreviewPositionSolid(): void {
        updateThumbPreviewPositionSolid(contextSolid, previewSolid);
      },
      resizeObserverSolid = observePreviewResizeSolid(
        shellSolid,
        updatePreviewPositionSolid,
      );
    updatePreviewPositionSolid();
    shellSolid?.addEventListener("scroll", updatePreviewPositionSolid, {
      passive: true,
    });
    return (): void => {
      shellSolid?.removeEventListener("scroll", updatePreviewPositionSolid);
      resizeObserverSolid?.disconnect();
    };
  },
  buildThumbPreviewResultSolid = function buildThumbPreviewResultSolid(
    stateSolid: ThumbPreviewState,
    hideThumbPreviewSolid: (noteIdSolid: number) => void,
    registerThumbElementSolid: (
      noteIdSolid: number,
      elementSolid?: LockedHTMLElement | null,
    ) => void,
    showThumbPreviewSolid: (noteIdSolid: number) => void,
  ): ThumbPreviewResult {
    return {
      hideThumbPreview: hideThumbPreviewSolid,
      registerThumbElement: registerThumbElementSolid,
      get thumbPreview(): ThumbPreview | undefined {
        return stateSolid.thumbPreview;
      },
      showThumbPreview: showThumbPreviewSolid,
    };
  },
  useShowcasePickerThumbPreviewSolid =
    function useShowcasePickerThumbPreviewSolid({
      listRef: listRefSolid,
    }: UseShowcasePickerThumbPreviewOptions): ThumbPreviewResult {
      const [thumbPreviewSignal, setThumbPreview] = createSignal<
          ThumbPreview | undefined
        >(undefined),
        thumbElementsReference: LockedReferenceObject<ThumbElementsMap> = {
          current: new Map<number, LockedHTMLElement>(),
        },
        stateSolid: ThumbPreviewState = {
          setThumbPreview,
          thumbElementsReference,
          get thumbPreview(): ThumbPreview | undefined {
            return thumbPreviewSignal();
          },
        },
        contextSolid: ThumbPreviewContext = {
          listRef: listRefSolid,
          setThumbPreview,
          thumbElementsReference,
        };

      createEffect(
        () => stateSolid.thumbPreview,
        (previewSolid: ThumbPreview | undefined): (() => void) | undefined => {
          if (!previewSolid) {
            return undefined;
          }
          return observeThumbPreviewSolid(contextSolid, previewSolid);
        },
      );

      return buildThumbPreviewResultSolid(
        stateSolid,
        hideThumbPreviewForSolid.bind(undefined, contextSolid),
        registerThumbElementForSolid.bind(undefined, contextSolid),
        showThumbPreviewForSolid.bind(undefined, contextSolid),
      );
    };

export default useShowcasePickerThumbPreviewSolid;
