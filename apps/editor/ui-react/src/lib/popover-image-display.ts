import imagePreloadModule from "./image-preload";

interface ShowSequenceContext {
  readonly keyHeldRef: LockedReferenceObject<boolean>;
  readonly requestSeqRef: LockedReferenceObject<number>;
  readonly setDisplayedSrc: (source: string | undefined) => void;
  readonly shownSeqRef: LockedReferenceObject<number>;
}

const { getPreloadedImage } = imagePreloadModule,
  displaySourceValue = function displaySourceValue(
    source: string | undefined,
  ): string | undefined {
    if (source === undefined || source === "") {
      return undefined;
    }
    return source;
  },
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

    Reflect.set(context.shownSeqRef, "current", seq);
    context.setDisplayedSrc(displaySourceValue(source));
  },
  probeImageSource = function probeImageSource(
    source: string,
    warmed: LockedHTMLImageElement | undefined,
  ): LockedHTMLImageElement {
    const probe = (function resolveProbeImage(): LockedHTMLImageElement {
      if (warmed && (warmed.complete || typeof warmed.decode === "function")) {
        return warmed;
      }
      return new Image();
    })();

    Reflect.set(probe, "fetchPriority", "high");

    if (probe !== warmed) {
      Reflect.set(probe, "src", source);
    }

    return probe;
  },
  decodeImageAndShow = async function decodeImageAndShow(
    probe: LockedHTMLImageElement,
    show: () => void,
  ): Promise<void> {
    try {
      await probe.decode();
    } catch {
      // A decode failure still reveals the source; the browser paints it.
    }
    show();
  },
  attachProbeRevealListeners = function attachProbeRevealListeners(
    probe: LockedHTMLImageElement,
    show: () => void,
  ): void {
    const reveal = function reveal(): void {
      probe.removeEventListener("load", reveal);
      probe.removeEventListener("error", reveal);
      show();
    };
    probe.addEventListener("load", reveal);
    probe.addEventListener("error", reveal);
  },
  showWhenProbed = function showWhenProbed(
    probe: LockedHTMLImageElement,
    show: () => void,
  ): void {
    if (probe.complete && probe.naturalWidth > 0) {
      show();
      return;
    }
    if (typeof probe.decode === "function") {
      void decodeImageAndShow(probe, show);
      return;
    }
    attachProbeRevealListeners(probe, show);
  },
  scheduleSourceDisplay = function scheduleSourceDisplay(
    source: string,
    show: () => void,
  ): void {
    const warmed = getPreloadedImage({ source });

    if (warmed?.complete === true && warmed.naturalWidth > 0) {
      show();
      return;
    }

    showWhenProbed(probeImageSource(source, warmed), show);
  },
  incrementRequestSeq = function incrementRequestSeq(
    context: ShowSequenceContext,
  ): number {
    const nextSeq = context.requestSeqRef.current + 1;
    Reflect.set(context.requestSeqRef, "current", nextSeq);
    return nextSeq;
  },
  // The visible image only ever switches to a source that is already decoded,
  // So holding an arrow key never paints an empty frame. While the key is
  // Held, earlier sources that finish still show, so the plates keep flowing,
  // But an older one never replaces a newer one. Once the key is released only
  // The latest source may paint, so the plates stop where the user let go.
  runPopoverSourceDisplay = function runPopoverSourceDisplay(
    source: string | undefined,
    context: ShowSequenceContext,
  ): void {
    const seq = incrementRequestSeq(context),
      show = (): void => {
        showIfLatestSource(context, seq, source);
      };
    if (source === undefined || source === "") {
      show();
      return;
    }
    // The neighbour prefetch may already hold this URL. Reuse its element so
    // Paging waits on the one load already in flight instead of starting a
    // Second probe, and paint immediately when it has finished.
    scheduleSourceDisplay(source, show);
  },
  popoverImageDisplayModule = {
    displaySourceValue,
    runPopoverSourceDisplay,
  };

export default popoverImageDisplayModule;
