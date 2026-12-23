import { useEffect, useRef, useState } from "react";
import showcasePickerListHelpersModule from "./showcase-picker-list-helpers";

interface ThumbPreview {
  readonly noteId: number;
  readonly offsetY: number;
}

// The thumbnail preview bubble: position, visibility, and the element
// Registry that keeps it clamped inside the scrolling list viewport.
const { PREVIEW_MARGIN, observePreviewResize } =
    showcasePickerListHelpersModule,
  useShowcasePickerThumbPreview = function useShowcasePickerThumbPreview({
    listRef,
  }: {
    readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  }): {
    hideThumbPreview: (noteId: number) => void;
    registerThumbElement: (
      noteId: number,
      element?: LockedHTMLElement | null,
    ) => void;
    showThumbPreview: (noteId: number) => void;
    thumbPreview: ThumbPreview | undefined;
  } {
    const [thumbPreview, setThumbPreview] = useState<
        ThumbPreview | undefined
      >(),
      thumbElementsReference = useRef<Map<number, LockedHTMLElement>>(
        new Map(),
      ),
      showThumbPreview = function showThumbPreview(noteId: number): void {
        setThumbPreview({ noteId, offsetY: 0 });
      },
      hideThumbPreview = function hideThumbPreview(noteId: number): void {
        setThumbPreview(
          (current: ThumbPreview | undefined): ThumbPreview | undefined => {
            if (current?.noteId === noteId) {
              return undefined;
            }
            return current;
          },
        );
      },
      registerThumbElement = function registerThumbElement(
        noteId: number,
        element?: LockedHTMLElement | null,
      ): void {
        if (!element) {
          thumbElementsReference.current.delete(noteId);
          return;
        }

        thumbElementsReference.current.set(noteId, element);
      };

    // Keep the preview bubble inside the scrolling list: measure the hovered
    // Thumbnail against the list viewport and shift the bubble so it never
    // Bleeds past the top or bottom edge. Re-clamps on scroll and resize, and
    // Drops the preview when its row scrolls out of the virtual window.
    useEffect((): undefined | (() => void) => {
      if (!thumbPreview) {
        return undefined;
      }

      const preview = thumbPreview,
        shell = listRef.current,
        updatePreviewPosition = function updatePreviewPosition(): void {
          const shellElement = listRef.current,
            thumbElement = thumbElementsReference.current.get(preview.noteId);

          if (!shellElement || !thumbElement) {
            setThumbPreview(undefined);
            return;
          }

          {
            const shellBounds = shellElement.getBoundingClientRect(),
              thumbBounds = thumbElement.getBoundingClientRect(),
              previewHeight = 186,
              desiredTop =
                thumbBounds.top + thumbBounds.height / 2 - previewHeight / 2,
              minTop = shellBounds.top + PREVIEW_MARGIN,
              maxTop = shellBounds.bottom - previewHeight - PREVIEW_MARGIN,
              clampedTop = Math.min(Math.max(desiredTop, minTop), maxTop),
              offsetY = Math.round(clampedTop - desiredTop);

            setThumbPreview((current) => {
              if (current && current.noteId === preview.noteId) {
                if (current.offsetY === offsetY) {
                  return current;
                }
                return { ...current, offsetY };
              }
              return current;
            });
          }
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
    }, [listRef, thumbPreview]);

    return {
      hideThumbPreview,
      registerThumbElement,
      showThumbPreview,
      thumbPreview,
    };
  };

export default useShowcasePickerThumbPreview;
