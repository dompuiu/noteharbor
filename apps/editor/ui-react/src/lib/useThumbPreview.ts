import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

export interface ThumbPreviewState {
  noteId: number;
  top: number | null;
  left: number | null;
}

const THUMB_PREVIEW_MARGIN = 8,
  THUMB_PREVIEW_GAP = 12;

interface UseThumbPreviewOptions {
  tableScrollRef: RefObject<HTMLElement | null>;
}

// The one preview bubble the table hosts in a portal. Rows register their
// thumbnail element here; the bubble follows the pointer row and is repositioned
// against the scrollport so it never runs under the header or past the last row.
export function useThumbPreview({ tableScrollRef }: UseThumbPreviewOptions) {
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
      // row, so it is nudged up or down to stay inside the rows area instead of
      // running under the header or past the last row. It is one portal-hosted
      // bubble for the whole table, not a hidden node in every row.
      function updateThumbPreviewPosition() {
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

          setThumbPreviewState((current) =>
            current && current.noteId === previewNoteId
              ? current.top === top && current.left === left
                ? current
                : { ...current, top, left }
              : current,
          );
        }
      }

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

  function showThumbPreview(noteId: number) {
    setThumbPreviewState({ noteId, top: null, left: null });
  }

  function hideThumbPreview(noteId: number) {
    setThumbPreviewState((current) =>
      current?.noteId === noteId ? null : current,
    );
  }

  return {
    hideThumbPreview,
    setThumbPreviewState,
    showThumbPreview,
    thumbPreviewElementMapRef,
    thumbPreviewState,
  };
}
