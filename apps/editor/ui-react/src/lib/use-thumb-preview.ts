import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";

interface ThumbPreviewState {
  noteId: number;
  top: number | undefined;
  left: number | undefined;
}

interface ThumbPreviewPosition {
  left: number;
  top: number;
}

interface SyncThumbPreviewOptions {
  setThumbPreviewState: Dispatch<SetStateAction<ThumbPreviewState | undefined>>;
  state: ThumbPreviewState | undefined;
  tableScrollRef: RefObject<HTMLElement | null>;
  thumbPreviewElementMapRef: RefObject<Map<number, HTMLElement>>;
}

// The one preview bubble the table hosts in a portal. Rows register their
// Thumbnail element here; the bubble follows the pointer row and is repositioned
// Against the scrollport so it never runs under the header or past the last row.
const THUMB_PREVIEW_MARGIN = 8,
  THUMB_PREVIEW_GAP = 12,
  computeThumbPreviewPosition = function computeThumbPreviewPosition(
    thumbElement: HTMLElement,
    scrollerElement: HTMLElement,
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
    scrollerElement: HTMLElement,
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
      return;
    }

    {
      const updateThumbPreviewPosition = function updateThumbPreviewPosition() {
        const thumbElement =
          options.thumbPreviewElementMapRef.current.get(previewNoteId);

        if (!thumbElement) {
          options.setThumbPreviewState(undefined);
          return;
        }

        options.setThumbPreviewState((current) =>
          withThumbPreviewPosition(
            current,
            previewNoteId,
            computeThumbPreviewPosition(thumbElement, scroller),
          ),
        );
      };

      updateThumbPreviewPosition();

      return attachThumbPreviewListeners(scroller, updateThumbPreviewPosition);
    }
  },
  useThumbPreview = function useThumbPreview({
    tableScrollRef,
  }: UseThumbPreviewOptions) {
    const thumbPreviewElementMapReference = useRef(
        new Map<number, HTMLElement>(),
      ),
      [thumbPreviewState, setThumbPreviewState] = useState<
        ThumbPreviewState | undefined
      >();

    useEffect(
      () =>
        // The preview hangs beside the thumbnail. It is 138px tall against a 45px
        // Row, so it is nudged up or down to stay inside the rows area instead of
        // Running under the header or past the last row. It is one portal-hosted
        // Bubble for the whole table, not a hidden node in every row.
        syncThumbPreviewPosition({
          setThumbPreviewState,
          state: thumbPreviewState,
          tableScrollRef,
          thumbPreviewElementMapRef: thumbPreviewElementMapReference,
        }),
      [tableScrollRef, thumbPreviewState],
    );

    {
      const showThumbPreview = function showThumbPreview(noteId: number) {
          setThumbPreviewState({ left: undefined, noteId, top: undefined });
        },
        hideThumbPreview = function hideThumbPreview(noteId: number) {
          setThumbPreviewState((current) => {
            if (current?.noteId === noteId) {
              return;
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
  tableScrollRef: RefObject<HTMLElement | null>;
}

export default useThumbPreview;
