/* oxlint-disable eslint/capitalized-comments, eslint/init-declarations, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types, unicorn/no-null, unicorn-js/consistent-arrow-return-style, unicorn-js/no-adjacent-block-comments -- Thumb preview owns one portal bubble's state, element registry and rAF-throttled scroll/resize sync. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { type Setter, createEffect, createSignal } from "solid-js";

interface ThumbPreviewState {
  readonly noteId: number;
}

interface ThumbPreviewPosition {
  readonly left: number;
  readonly top: number;
}

interface SyncThumbPreviewOptions {
  readonly previewRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly setThumbPreviewState: Setter<ThumbPreviewState | undefined>;
  readonly thumbPreviewElementMapRef: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
}

interface UseThumbPreviewOptions {
  readonly tableScrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

interface ThumbPreviewHandle {
  readonly hideThumbPreview: (noteId: number) => void;
  readonly setThumbPreviewState: Setter<ThumbPreviewState | undefined>;
  readonly showThumbPreview: (noteId: number) => void;
  readonly thumbPreviewElementMapRef: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
  readonly thumbPreviewRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly thumbPreviewState: ThumbPreviewState | undefined;
}

// The one preview bubble the table hosts in a portal. Rows register their
// Thumbnail element here; the bubble follows the hovered row and is positioned
// Against the scrollport so it never runs under the header or past the last row.
const THUMB_PREVIEW_MARGIN = 8,
  THUMB_PREVIEW_GAP = 12,
  THUMB_PREVIEW_HEIGHT = 138,
  THUMB_PREVIEW_WIDTH = 226,
  thumbPreviewTop = function thumbPreviewTop(
    thumbBounds: LockedDOMRect,
    scrollerBounds: LockedDOMRect,
    headerBottom: number,
  ): number {
    const desiredTop =
        thumbBounds.top + thumbBounds.height / 2 - THUMB_PREVIEW_HEIGHT / 2,
      minTop = Math.max(
        scrollerBounds.top + THUMB_PREVIEW_MARGIN,
        headerBottom + THUMB_PREVIEW_MARGIN,
      ),
      maxTop =
        scrollerBounds.bottom - THUMB_PREVIEW_HEIGHT - THUMB_PREVIEW_MARGIN;
    return Math.round(Math.min(Math.max(desiredTop, minTop), maxTop));
  },
  thumbPreviewLeft = function thumbPreviewLeft(
    thumbBounds: LockedDOMRect,
  ): number {
    return Math.round(
      Math.min(
        thumbBounds.right + THUMB_PREVIEW_GAP,
        window.innerWidth - THUMB_PREVIEW_WIDTH - THUMB_PREVIEW_MARGIN,
      ),
    );
  },
  /* jscpd:ignore-start */
  computeThumbPreviewPosition = function computeThumbPreviewPosition(
    thumbElement: LockedHTMLElement,
    scrollerElement: LockedHTMLDivElement,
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
      `translate(${String(position.left)}px, ${String(position.top)}px)`,
    );
  },
  /* jscpd:ignore-end */
  repositionThumbPreview = function repositionThumbPreview(
    options: Readonly<SyncThumbPreviewOptions>,
    previewNoteId: number,
    scroller: LockedHTMLDivElement,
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
  startThumbPreviewSync = function startThumbPreviewSync(
    options: Readonly<SyncThumbPreviewOptions>,
    previewNoteId: number,
    scroller: LockedHTMLDivElement,
  ): () => void {
    let frameId: number | undefined;
    const update = function update(): void {
        repositionThumbPreview(options, previewNoteId, scroller);
      },
      scheduleUpdate = function scheduleUpdate(): void {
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
  useThumbPreview = function useThumbPreview(
    options: Readonly<UseThumbPreviewOptions>,
  ): ThumbPreviewHandle {
    const [thumbPreviewState, setThumbPreviewState] = createSignal<
        ThumbPreviewState | undefined
      >(),
      thumbPreviewElementMapReference: LockedReferenceObject<
        Readonly<Map<number, LockedHTMLElement>>
      > = { current: new Map<number, LockedHTMLElement>() },
      thumbPreviewReference: LockedReferenceObject<LockedHTMLElement | null> = {
        current: null,
      };

    createEffect(
      () => ({
        scroller: options.tableScrollRef.current,
        state: thumbPreviewState(),
      }),
      ({ scroller, state }): (() => void) | undefined => {
        if (state === undefined || scroller === null) {
          return undefined;
        }
        return startThumbPreviewSync(
          {
            previewRef: thumbPreviewReference,
            setThumbPreviewState,
            thumbPreviewElementMapRef: thumbPreviewElementMapReference,
          },
          state.noteId,
          scroller,
        );
      },
    );

    return {
      hideThumbPreview: (noteId): void => {
        setThumbPreviewState((current): ThumbPreviewState | undefined => {
          if (current?.noteId === noteId) {
            return undefined;
          }
          return current;
        });
      },
      setThumbPreviewState,
      showThumbPreview: (noteId): void => {
        setThumbPreviewState({ noteId });
      },
      thumbPreviewElementMapRef: thumbPreviewElementMapReference,
      thumbPreviewRef: thumbPreviewReference,
      get thumbPreviewState(): ThumbPreviewState | undefined {
        return thumbPreviewState();
      },
    };
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { ThumbPreviewState };
export default useThumbPreview;
