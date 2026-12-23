import {
  type Dispatch,
  type RefObject,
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

// The one preview bubble the table hosts in a portal. Rows register their
// Thumbnail element here; the bubble follows the pointer row and is repositioned
// Against the scrollport so it never runs under the header or past the last row.
const THUMB_PREVIEW_MARGIN = 8,
  THUMB_PREVIEW_GAP = 12,
  computeThumbPreviewPosition = function computeThumbPreviewPosition(
    thumbElement: LockedHTMLElement,
    scrollerElement: LockedHTMLElement,
  ): ThumbPreviewPosition {
    const scrollerBounds = scrollerElement.getBoundingClientRect(),
      thumbBounds = thumbElement.getBoundingClientRect(),
      headerBottom =
        scrollerElement.querySelector("thead")?.getBoundingClientRect()
          .bottom ?? scrollerBounds.top,
      previewHeight = 138,
      previewWidth = 226,
      desiredTop = thumbBounds.top + thumbBounds.height / 2 - previewHeight / 2,
      minTop = Math.max(
        scrollerBounds.top + THUMB_PREVIEW_MARGIN,
        headerBottom + THUMB_PREVIEW_MARGIN,
      ),
      maxTop = scrollerBounds.bottom - previewHeight - THUMB_PREVIEW_MARGIN,
      top = Math.round(Math.min(Math.max(desiredTop, minTop), maxTop)),
      left = Math.round(
        Math.min(
          thumbBounds.right + THUMB_PREVIEW_GAP,
          window.innerWidth - previewWidth - THUMB_PREVIEW_MARGIN,
        ),
      );

    return { left, top };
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
  syncThumbPreviewPosition = function syncThumbPreviewPosition(
    options: SyncThumbPreviewOptions,
  ): (() => void) | undefined {
    const previewNoteId = options.state?.noteId,
      scroller = options.tableScrollRef.current;

    if (previewNoteId === undefined || !scroller) {
      return undefined;
    }

    {
      const updateThumbPreviewPosition =
        function updateThumbPreviewPosition(): void {
          const thumbElement =
            options.thumbPreviewElementMapRef.current.get(previewNoteId);

          if (!thumbElement) {
            options.setThumbPreviewState(undefined);
            return;
          }

          options.setThumbPreviewState((current) => {
            const returnValue = withThumbPreviewPosition(
              current,
              previewNoteId,
              computeThumbPreviewPosition(thumbElement, scroller),
            );
            return returnValue;
          });
        };

      updateThumbPreviewPosition();

      return attachThumbPreviewListeners(scroller, updateThumbPreviewPosition);
    }
  },
  useThumbPreview = function useThumbPreview({
    tableScrollRef,
  }: UseThumbPreviewOptions): {
    hideThumbPreview: (noteId: number) => void;
    setThumbPreviewState: Dispatch<
      SetStateAction<ThumbPreviewState | undefined>
    >;
    showThumbPreview: (noteId: number) => void;
    thumbPreviewElementMapRef: RefObject<Map<number, HTMLElement>>;
    thumbPreviewState: ThumbPreviewState | undefined;
  } {
    const thumbPreviewElementMapReference = useRef(
        new Map<number, HTMLElement>(),
      ),
      [thumbPreviewState, setThumbPreviewState] = useState<
        ThumbPreviewState | undefined
      >();

    useEffect(() => {
      const returnValue = syncThumbPreviewPosition({
        setThumbPreviewState,
        state: thumbPreviewState,
        tableScrollRef,
        thumbPreviewElementMapRef: thumbPreviewElementMapReference,
      });
      return returnValue;
    }, [tableScrollRef, thumbPreviewState]);

    {
      const showThumbPreview = function showThumbPreview(noteId: number): void {
          setThumbPreviewState({ left: undefined, noteId, top: undefined });
        },
        hideThumbPreview = function hideThumbPreview(noteId: number): void {
          setThumbPreviewState((current): ThumbPreviewState | undefined => {
            if (current?.noteId === noteId) {
              return undefined;
            }
            return current;
          });
        };

      return {
        hideThumbPreview,
        setThumbPreviewState,
        showThumbPreview,
        thumbPreviewElementMapRef: thumbPreviewElementMapReference,
        thumbPreviewState,
      };
    }
  };

interface UseThumbPreviewOptions {
  readonly tableScrollRef: LockedReferenceObject<LockedHTMLElement | null>;
}

export default useThumbPreview;
