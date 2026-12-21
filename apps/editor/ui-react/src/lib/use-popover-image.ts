import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import imagePreloadModule from "./image-preload";
import slideshowPreviewModule from "./slideshow-preview";

interface FailedImage {
  file: string;
  src: string | undefined;
}

interface PopoverImage {
  displayedSrc: string | undefined;
  failImage: (source: string | undefined) => void;
  fileName: string;
  fullLoaded: boolean;
  hasImage: boolean;
  hasSource: boolean;
  imageFailed: boolean;
  keyHeldRef: RefObject<boolean>;
  pageWithKey: (event: KeyboardEvent, move: () => void) => void;
}

interface ShowSequenceContext {
  keyHeldRef: RefObject<boolean>;
  requestSeqRef: RefObject<number>;
  setDisplayedSrc: (source: string | undefined) => void;
  shownSeqRef: RefObject<number>;
}

// The visible scan only ever switches to a source that is already decoded.
// Paging and the failure state share the source refs so the popover can name a
// Missing file and keep the plates flowing under a held arrow key.
const { fileNameFromPath } = slideshowPreviewModule,
  { getPreloadedImage } = imagePreloadModule,
  showIfLatestSource = function showIfLatestSource(
    context: ShowSequenceContext,
    seq: number,
    source: string | undefined,
  ): void {
    const isLatest = seq === context.requestSeqRef.current;

    if (!(
      seq > context.shownSeqRef.current &&
      (isLatest || context.keyHeldRef.current)
    )) {
      return;
    }

    context.shownSeqRef.current = seq;
    context.setDisplayedSrc(source || undefined);
  },
  probeImageSource = function probeImageSource(
    source: string,
    warmed: HTMLImageElement | undefined,
  ): HTMLImageElement {
    let probe;

    if (warmed && (warmed.complete || typeof warmed.decode === "function")) {
      probe = warmed;
    } else {
      probe = new Image();
    }

    probe.fetchPriority = "high";

    if (probe !== warmed) {
      probe.src = source;
    }

    return probe;
  },
  showWhenProbed = function showWhenProbed(
    probe: HTMLImageElement,
    show: () => void,
  ): void {
    if (probe.complete && probe.naturalWidth > 0) {
      show();
    } else if (typeof probe.decode === "function") {
      const decodeAndShow = async function decodeAndShow(): Promise<void> {
        try {
          await probe.decode();
        } catch {
          // A decode failure still reveals the source; the browser paints it.
        }
        show();
      };

      void decodeAndShow();
    } else {
      const reveal = function reveal(): void {
        probe.removeEventListener("load", reveal);
        probe.removeEventListener("error", reveal);
        show();
      };
      probe.addEventListener("load", reveal);
      probe.addEventListener("error", reveal);
    }
  },
  scheduleSourceDisplay = function scheduleSourceDisplay(
    source: string,
    show: () => void,
  ): void {
    const warmed = getPreloadedImage({ source });

    if (warmed?.complete && warmed.naturalWidth > 0) {
      show();
      return;
    }

    showWhenProbed(probeImageSource(source, warmed), show);
  },
  usePopoverImage = function usePopoverImage({
    src,
    thumb,
  }: {
    src: string | undefined;
    thumb: string | undefined;
  }): PopoverImage {
    const requestSeqReference = useRef(0),
      shownSeqReference = useRef(0),
      keyHeldReference = useRef(false),
      [displayedSource, setDisplayedSource] = useState<string | undefined>(),
      [failedImage, setFailedImage] = useState<FailedImage | undefined>(),
      hasSource = Boolean(src),
      fullLoaded = hasSource && displayedSource === src,
      // A scan whose row exists but whose file has gone renders the browser's
      // Broken-image glyph. Folding that into the same missing-image state as an
      // Absent side means the collector sees one honest answer either way. The
      // Failed source is remembered by URL, so paging to another image clears it,
      // And the failing file is kept so the quiet line names the real casualty.
      imageFailed = hasSource && failedImage?.src === src,
      hasImage = hasSource && !imageFailed;

    // The visible image only ever switches to a source that is already decoded,
    // So holding an arrow key never paints an empty frame. While the key is
    // Held, earlier sources that finish still show, so the plates keep flowing,
    // But an older one never replaces a newer one. Once the key is released only
    // The latest source may paint, so the plates stop where the user let go.
    useLayoutEffect(() => {
      requestSeqReference.current += 1;
      const seq = requestSeqReference.current,
        context: ShowSequenceContext = {
          keyHeldRef: keyHeldReference,
          requestSeqRef: requestSeqReference,
          setDisplayedSrc: setDisplayedSource,
          shownSeqRef: shownSeqReference,
        },
        show = () => showIfLatestSource(context, seq, src);

      if (!src) {
        show();
        return;
      }

      // The neighbour prefetch may already hold this URL. Reuse its element so
      // Paging waits on the one load already in flight instead of starting a
      // Second probe, and paint immediately when it has finished.
      scheduleSourceDisplay(src, show);
    }, [src]);

    useLayoutEffect(() => {
      const release = function release() {
        keyHeldReference.current = false;
      };

      addEventListener("keyup", release);
      window.addEventListener("blur", release);

      return () => {
        removeEventListener("keyup", release);
        window.removeEventListener("blur", release);
      };
    }, []);

    // A broken <img> records the source it was actually asked to paint, so a
    // Late error from the previous page cannot mark the incoming one missing.
    // Only the current page's own scan or thumbnail can fail it, and the
    // Failure is keyed to the canonical full scan the empty state names.
    {
      const failImage = function failImage(source: string | undefined): void {
          if (!source || (source !== src && source !== thumb)) {
            return;
          }

          setFailedImage({
            file: fileNameFromPath(source),
            src: src || undefined,
          });
        },
        // A held key repeats faster than slow machines decode, so repeats wait for
        // The current image. Otherwise the queued repeats keep paging after release.
        isStillDecoding = function isStillDecoding(event: {
          repeat: boolean;
        }): boolean {
          return (
            event.repeat &&
            shownSeqReference.current < requestSeqReference.current
          );
        },
        pageWithKey = function pageWithKey(
          event: KeyboardEvent,
          move: () => void,
        ): void {
          if (isStillDecoding(event)) {
            event.preventDefault();
            return;
          }

          move();
        };
      let fileNameValue;

      if (imageFailed && failedImage) {
        fileNameValue = failedImage.file;
      } else {
        fileNameValue = "";
      }
      return {
        displayedSrc: displayedSource,
        failImage,
        fileName: fileNameValue,
        fullLoaded,
        hasImage,
        hasSource,
        imageFailed,
        keyHeldRef: keyHeldReference,
        pageWithKey,
      };
    }
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { PopoverImage };

export default usePopoverImage;
