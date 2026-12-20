import { useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { getPreloadedImage } from "./imagePreload";
import { fileNameFromPath } from "./slideshowPreview";

interface FailedImage {
  file: string;
  src: string | null;
}

export interface PopoverImage {
  displayedSrc: string | null;
  failImage: (source: string | null | undefined) => void;
  fileName: string;
  fullLoaded: boolean;
  hasImage: boolean;
  hasSource: boolean;
  imageFailed: boolean;
  keyHeldRef: RefObject<boolean>;
  pageWithKey: (event: KeyboardEvent, move: () => void) => void;
}

// The visible scan only ever switches to a source that is already decoded.
// Paging and the failure state share the source refs so the popover can name a
// missing file and keep the plates flowing under a held arrow key.
export function usePopoverImage({
  src,
  thumb,
}: {
  src: string | null;
  thumb: string | null;
}): PopoverImage {
  const requestSeqRef = useRef(0),
    shownSeqRef = useRef(0),
    keyHeldRef = useRef(false),
    [displayedSrc, setDisplayedSrc] = useState<string | null>(null),
    [failedImage, setFailedImage] = useState<FailedImage | null>(null),
    hasSource = Boolean(src),
    fullLoaded = hasSource && displayedSrc === src,
    // A scan whose row exists but whose file has gone renders the browser's
    // broken-image glyph. Folding that into the same missing-image state as an
    // absent side means the collector sees one honest answer either way. The
    // failed source is remembered by URL, so paging to another image clears it,
    // and the failing file is kept so the quiet line names the real casualty.
    imageFailed = hasSource && failedImage?.src === src,
    hasImage = hasSource && !imageFailed;

  // The visible image only ever switches to a source that is already decoded,
  // so holding an arrow key never paints an empty frame. While the key is
  // held, earlier sources that finish still show, so the plates keep flowing,
  // but an older one never replaces a newer one. Once the key is released only
  // the latest source may paint, so the plates stop where the user let go.
  useLayoutEffect(() => {
    requestSeqRef.current += 1;
    const seq = requestSeqRef.current,
      show = () => {
        const latest = seq === requestSeqRef.current;

        if (seq > shownSeqRef.current && (latest || keyHeldRef.current)) {
          shownSeqRef.current = seq;
          setDisplayedSrc(src || null);
        }
      };

    if (!src) {
      show();
      return;
    }

    // The neighbour prefetch may already hold this URL. Reuse its element so
    // paging waits on the one load already in flight instead of starting a
    // second probe, and paint immediately when it has finished.
    {
      const warmed = getPreloadedImage(src);

      if (warmed?.complete && warmed.naturalWidth > 0) {
        show();
        return;
      }

      {
        const probe =
          warmed && (warmed.complete || typeof warmed.decode === "function")
            ? warmed
            : new Image();

        probe.fetchPriority = "high";

        if (probe !== warmed) {
          probe.src = src;
        }

        if (probe.complete && probe.naturalWidth > 0) {
          show();
        } else if (typeof probe.decode === "function") {
          probe.decode().then(show, show);
        } else {
          probe.onload = show;
          probe.onerror = show;
        }
      }
    }
  }, [src]);

  useLayoutEffect(() => {
    function release() {
      keyHeldRef.current = false;
    }

    window.addEventListener("keyup", release);
    window.addEventListener("blur", release);

    return () => {
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", release);
    };
  }, []);

  // A broken <img> records the source it was actually asked to paint, so a
  // late error from the previous page cannot mark the incoming one missing.
  // Only the current page's own scan or thumbnail can fail it, and the
  // failure is keyed to the canonical full scan the empty state names.
  function failImage(source: string | null | undefined): void {
    if (!source || (source !== src && source !== thumb)) {
      return;
    }

    setFailedImage({ file: fileNameFromPath(source), src: src || null });
  }

  // A held key repeats faster than slow machines decode, so repeats wait for
  // the current image. Otherwise the queued repeats keep paging after release.
  function stillDecoding(event: { repeat: boolean }): boolean {
    return event.repeat && shownSeqRef.current < requestSeqRef.current;
  }

  function pageWithKey(event: KeyboardEvent, move: () => void): void {
    if (stillDecoding(event)) {
      event.preventDefault();
      return;
    }

    move();
  }

  return {
    displayedSrc,
    failImage,
    fileName: imageFailed ? failedImage.file : "",
    fullLoaded,
    hasImage,
    hasSource,
    imageFailed,
    keyHeldRef,
    pageWithKey,
  };
}
