import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

export interface ThumbPreviewState {
  noteId: number;
  top: number | null;
  left: number | null;
}

let THUMB_PREVIEW_MARGIN = 8,
  THUMB_PREVIEW_GAP = 12;

// The one preview bubble the table hosts in a portal. Rows register their
// Thumbnail element here; the bubble follows the pointer row and is repositioned
// Against the scrollport so it never runs under the header or past the last row.
export const useThumbPreview = function useThumbPreview({
  tableScrollRef,
}: UseThumbPreviewOptions) {
  const thumbPreviewElementMapRef = useRef(new Map<number, HTMLElement>()),
    [thumbPreviewState, setThumbPreviewState] =
      useState<ThumbPreviewState | null>(null);

  useEffect(() => {
    if (!thumbPreviewState) {
      return;
    }

    const previewNoteId = thumbPreviewState.noteId,
      scroller = tableScrollRef.current;

    if (!scroller) {
      return;
    }

    {
      const scrollerElement = scroller;

      // The preview hangs beside the thumbnail. It is 138px tall against a 45px
      // Row, so it is nudged up or down to stay inside the rows area instead of
      // Running under the header or past the last row. It is one portal-hosted
      // Bubble for the whole table, not a hidden node in every row.
      let updateThumbPreviewPosition = function updateThumbPreviewPosition() {
        const thumbElement =
          thumbPreviewElementMapRef.current.get(previewNoteId);

        if (!thumbElement) {
          setThumbPreviewState(null);
          return;
        }

        {
          const scrollerBounds = scrollerElement.getBoundingClientRect(),
            thumbBounds = thumbElement.getBoundingClientRect(),
            headerBottom =
              scrollerElement.querySelector("thead")?.getBoundingClientRect()
                .bottom ?? scrollerBounds.top,
            previewHeight = 138,
            previewWidth = 226,
            desiredTop =
              thumbBounds.top + thumbBounds.height / 2 - previewHeight / 2,
            minTop = Math.max(
              scrollerBounds.top + THUMB_PREVIEW_MARGIN,
              headerBottom + THUMB_PREVIEW_MARGIN,
            ),
            maxTop =
              scrollerBounds.bottom - previewHeight - THUMB_PREVIEW_MARGIN,
            top = Math.round(Math.min(Math.max(desiredTop, minTop), maxTop)),
            left = Math.round(
              Math.min(
                thumbBounds.right + THUMB_PREVIEW_GAP,
                window.innerWidth - previewWidth - THUMB_PREVIEW_MARGIN,
              ),
            );

          setThumbPreviewState((current) => {
            if (current && current.noteId === previewNoteId) {
              if (current.top === top && current.left === left) {
                return current;
              }
              return { ...current, left, top };
            }
            return current;
          });
        }
      };

      updateThumbPreviewPosition();
      scroller.addEventListener("scroll", updateThumbPreviewPosition, {
        passive: true,
      });
      window.addEventListener("resize", updateThumbPreviewPosition);

      return () => {
        scroller.removeEventListener("scroll", updateThumbPreviewPosition);
        window.removeEventListener("resize", updateThumbPreviewPosition);
      };
    }
  }, [tableScrollRef, thumbPreviewState]);

  let showThumbPreview = function showThumbPreview(noteId: number) {
      setThumbPreviewState({ left: null, noteId, top: null });
    },
    hideThumbPreview = function hideThumbPreview(noteId: number) {
      setThumbPreviewState((current) => {
        if (current?.noteId === noteId) {
          return null;
        }
        return current;
      });
    };

  return {
    hideThumbPreview,
    setThumbPreviewState,
    showThumbPreview,
    thumbPreviewElementMapRef,
    thumbPreviewState,
  };
};

interface UseThumbPreviewOptions {
  tableScrollRef: RefObject<HTMLElement | null>;
}
