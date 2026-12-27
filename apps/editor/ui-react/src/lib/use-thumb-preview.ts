import {
  type Dispatch,
  type SetStateAction,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

interface ThumbPreviewState {
  readonly noteId: number;
}

interface ThumbPreviewPosition {
  readonly left: number;
  readonly top: number;
}

interface SyncThumbPreviewOptions {
  readonly previewRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly setThumbPreviewState: Dispatch<
    SetStateAction<ThumbPreviewState | undefined>
  >;
  readonly state: ThumbPreviewState | undefined;
  readonly tableScrollRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly thumbPreviewElementMapRef: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
}

interface UseThumbPreviewOptions {
  readonly tableScrollRef: LockedReferenceObject<LockedHTMLElement | null>;
}

interface ThumbPreviewResources {
  readonly elementMapReference: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
  readonly previewReference: LockedReferenceObject<LockedHTMLElement | null>;
  readonly setThumbPreviewState: Dispatch<
    SetStateAction<ThumbPreviewState | undefined>
  >;
  readonly thumbPreviewState: ThumbPreviewState | undefined;
}

interface ThumbPreviewHandle {
  readonly hideThumbPreview: (noteId: number) => void;
  readonly setThumbPreviewState: Dispatch<
    SetStateAction<ThumbPreviewState | undefined>
  >;
  readonly showThumbPreview: (noteId: number) => void;
  readonly thumbPreviewElementMapRef: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
  readonly thumbPreviewRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly thumbPreviewState: ThumbPreviewState | undefined;
}

// The one preview bubble the table hosts in a portal. Rows register their
// Thumbnail element here; the bubble follows the pointer row and is repositioned
// Against the scrollport so it never runs under the header or past the last row.
const THUMB_PREVIEW_MARGIN = 8,
  THUMB_PREVIEW_GAP = 12,
  thumbPreviewTop = function thumbPreviewTop(
    thumbBounds: LockedDOMRect,
    scrollerBounds: LockedDOMRect,
    headerBottom: number,
  ): number {
    const previewHeight = 138,
      desiredTop = thumbBounds.top + thumbBounds.height / 2 - previewHeight / 2,
      minTop = Math.max(
        scrollerBounds.top + THUMB_PREVIEW_MARGIN,
        headerBottom + THUMB_PREVIEW_MARGIN,
      ),
      maxTop = scrollerBounds.bottom - previewHeight - THUMB_PREVIEW_MARGIN;
    return Math.round(Math.min(Math.max(desiredTop, minTop), maxTop));
  },
  thumbPreviewLeft = function thumbPreviewLeft(
    thumbBounds: LockedDOMRect,
  ): number {
    const previewWidth = 226;
    return Math.round(
      Math.min(
        thumbBounds.right + THUMB_PREVIEW_GAP,
        window.innerWidth - previewWidth - THUMB_PREVIEW_MARGIN,
      ),
    );
  },
  computeThumbPreviewPosition = function computeThumbPreviewPosition(
    thumbElement: LockedHTMLElement,
    scrollerElement: LockedHTMLElement,
  ): ThumbPreviewPosition {
    const scrollerBounds = scrollerElement.getBoundingClientRect(),
      thumbBounds = thumbElement.getBoundingClientRect(),
      headerBottom =
        scrollerElement.querySelector("thead")?.getBoundingClientRect()
          .bottom ?? scrollerBounds.top;

    return {
      left: thumbPreviewLeft(thumbBounds),
      top: thumbPreviewTop(thumbBounds, scrollerBounds, headerBottom),
    };
  },
  applyThumbPreviewPosition = function applyThumbPreviewPosition(
    previewElement: LockedHTMLElement | null,
    position: ThumbPreviewPosition,
  ): void {
    if (previewElement === null) {
      return;
    }
    Reflect.set(previewElement.style, "left", "0px");
    Reflect.set(previewElement.style, "top", "0px");
    Reflect.set(
      previewElement.style,
      "transform",
      `translate(${position.left}px, ${position.top}px)`,
    );
  },
  repositionThumbPreview = function repositionThumbPreview(
    options: SyncThumbPreviewOptions,
    previewNoteId: number,
    scroller: LockedHTMLElement,
  ): void {
    const thumbElement =
      options.thumbPreviewElementMapRef.current.get(previewNoteId);

    if (!thumbElement) {
      options.setThumbPreviewState(undefined);
      return;
    }

    applyThumbPreviewPosition(
      options.previewRef.current,
      computeThumbPreviewPosition(thumbElement, scroller),
    );
  },
  // oxlint-disable-next-line max-lines-per-function -- small rAF-throttled scroll/resize sync
  startThumbPreviewSync = function startThumbPreviewSync(
    options: SyncThumbPreviewOptions,
    previewNoteId: number,
    scroller: LockedHTMLElement,
  ): () => void {
    // eslint-disable-next-line init-declarations -- frame is assigned by the first scheduled scroll/resize event
    let frameId: number | undefined;
    const update = (): void => {
        repositionThumbPreview(options, previewNoteId, scroller);
      },
      scheduleUpdate = (): void => {
        frameId ??= requestAnimationFrame(() => {
          frameId = undefined;
          update();
        });
      };
    update();
    scroller.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return (): void => {
      if (frameId !== undefined) {
        cancelAnimationFrame(frameId);
      }
      scroller.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  },
  syncThumbPreviewPosition = function syncThumbPreviewPosition(
    options: SyncThumbPreviewOptions,
  ): (() => void) | undefined {
    const previewNoteId = options.state?.noteId,
      scroller = options.tableScrollRef.current;

    if (previewNoteId === undefined || !scroller) {
      return undefined;
    }

    return startThumbPreviewSync(options, previewNoteId, scroller);
  },
  useThumbPreviewResources =
    function useThumbPreviewResources(): ThumbPreviewResources {
      const elementMapReference = useRef(new Map<number, LockedHTMLElement>()),
        previewReference = useRef<LockedHTMLElement | null>(null),
        [thumbPreviewState, setThumbPreviewState] = useState<
          ThumbPreviewState | undefined
        >();

      return {
        elementMapReference,
        previewReference,
        setThumbPreviewState,
        thumbPreviewState,
      };
    },
  // oxlint-disable-next-line max-lines-per-function -- small effect wiring scroll/resize sync
  useThumbPreviewSyncEffect = function useThumbPreviewSyncEffect(
    tableScrollReference: LockedReferenceObject<LockedHTMLElement | null>,
    resources: ThumbPreviewResources,
  ): void {
    // oxlint-disable-next-line arrow-body-style -- explicit return keeps this multiline hook under max-lines
    useLayoutEffect(() => {
      return syncThumbPreviewPosition({
        previewRef: resources.previewReference,
        setThumbPreviewState: resources.setThumbPreviewState,
        state: resources.thumbPreviewState,
        tableScrollRef: tableScrollReference,
        thumbPreviewElementMapRef: resources.elementMapReference,
      });
    }, [
      resources.elementMapReference,
      resources.previewReference,
      resources.setThumbPreviewState,
      resources.thumbPreviewState,
      tableScrollReference,
    ]);
  },
  showThumbPreviewFor = function showThumbPreviewFor(
    resources: ThumbPreviewResources,
    noteId: number,
  ): void {
    resources.setThumbPreviewState({ noteId });
  },
  hideThumbPreviewFor = function hideThumbPreviewFor(
    resources: ThumbPreviewResources,
    noteId: number,
  ): void {
    resources.setThumbPreviewState((current): ThumbPreviewState | undefined => {
      if (current?.noteId === noteId) {
        return undefined;
      }
      return current;
    });
  },
  createThumbPreviewHandle = function createThumbPreviewHandle(
    resources: ThumbPreviewResources,
  ): ThumbPreviewHandle {
    return {
      hideThumbPreview: (noteId): void => {
        hideThumbPreviewFor(resources, noteId);
      },
      setThumbPreviewState: resources.setThumbPreviewState,
      showThumbPreview: (noteId): void => {
        showThumbPreviewFor(resources, noteId);
      },
      thumbPreviewElementMapRef: resources.elementMapReference,
      thumbPreviewRef: resources.previewReference,
      thumbPreviewState: resources.thumbPreviewState,
    };
  },
  useThumbPreview = function useThumbPreview({
    tableScrollRef: tableScrollReference,
  }: UseThumbPreviewOptions): ThumbPreviewHandle {
    const resources = useThumbPreviewResources();

    useThumbPreviewSyncEffect(tableScrollReference, resources);
    return createThumbPreviewHandle(resources);
  };

export default useThumbPreview;
