import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";

interface ThumbPreviewState {
  readonly noteId: number;
  readonly top: number | undefined;
  readonly left: number | undefined;
}

interface ThumbPreviewPosition {
  readonly left: number;
  readonly top: number;
}

interface SyncThumbPreviewOptions {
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
  withThumbPreviewPosition = function withThumbPreviewPosition(
    current: ThumbPreviewState | undefined,
    previewNoteId: number,
    position: ThumbPreviewPosition,
  ): ThumbPreviewState | undefined {
    if (!current || current.noteId !== previewNoteId) {
      return current;
    }

    if (current.top === position.top && current.left === position.left) {
      return current;
    }

    return { ...current, ...position };
  },
  attachThumbPreviewListeners = function attachThumbPreviewListeners(
    scrollerElement: LockedHTMLElement,
    update: () => void,
  ): () => void {
    scrollerElement.addEventListener("scroll", update, {
      passive: true,
    });
    window.addEventListener("resize", update);

    return () => {
      scrollerElement.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  },
  setThumbPreviewPosition = function setThumbPreviewPosition(
    options: SyncThumbPreviewOptions,
    previewNoteId: number,
    position: ThumbPreviewPosition,
  ): void {
    options.setThumbPreviewState((current): ThumbPreviewState | undefined => {
      const returnValue = withThumbPreviewPosition(
        current,
        previewNoteId,
        position,
      );
      return returnValue;
    });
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

    setThumbPreviewPosition(
      options,
      previewNoteId,
      computeThumbPreviewPosition(thumbElement, scroller),
    );
  },
  startThumbPreviewSync = function startThumbPreviewSync(
    options: SyncThumbPreviewOptions,
    previewNoteId: number,
    scroller: LockedHTMLElement,
  ): () => void {
    const updateThumbPreviewPosition =
      function updateThumbPreviewPosition(): void {
        repositionThumbPreview(options, previewNoteId, scroller);
      };

    updateThumbPreviewPosition();
    return attachThumbPreviewListeners(scroller, updateThumbPreviewPosition);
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
        [thumbPreviewState, setThumbPreviewState] = useState<
          ThumbPreviewState | undefined
        >();

      return {
        elementMapReference,
        setThumbPreviewState,
        thumbPreviewState,
      };
    },
  useThumbPreviewSyncEffect = function useThumbPreviewSyncEffect(
    tableScrollReference: LockedReferenceObject<LockedHTMLElement | null>,
    resources: ThumbPreviewResources,
  ): void {
    useEffect(() => {
      const returnValue = syncThumbPreviewPosition({
        setThumbPreviewState: resources.setThumbPreviewState,
        state: resources.thumbPreviewState,
        tableScrollRef: tableScrollReference,
        thumbPreviewElementMapRef: resources.elementMapReference,
      });
      return returnValue;
    }, [
      resources.elementMapReference,
      resources.setThumbPreviewState,
      tableScrollReference,
      resources.thumbPreviewState,
    ]);
  },
  showThumbPreviewFor = function showThumbPreviewFor(
    resources: ThumbPreviewResources,
    noteId: number,
  ): void {
    resources.setThumbPreviewState({ left: undefined, noteId, top: undefined });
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
