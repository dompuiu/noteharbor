/* oxlint-disable typescript/prefer-readonly-parameter-types -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import imagePreloadModule from "./image-preload";

interface ShowSequenceContext {
  readonly keyHeldRef: LockedReferenceObject<boolean>;
  readonly requestSeqRef: LockedReferenceObject<number>;
  readonly setDisplayedSrc: (source: string | undefined) => void;
  readonly shownSeqRef: LockedReferenceObject<number>;
}

const { getPreloadedImage } = imagePreloadModule,
  displaySourceValueSolid = function displaySourceValueSolid(
    sourceSolid: string | undefined,
  ): string | undefined {
    if (sourceSolid === undefined || sourceSolid === "") {
      return undefined;
    }
    return sourceSolid;
  },
  showIfLatestSourceSolid = function showIfLatestSourceSolid(
    contextSolid: ShowSequenceContext,
    seqSolid: number,
    sourceSolid: string | undefined,
  ): void {
    const isLatestSolid = seqSolid === contextSolid.requestSeqRef.current;
    if (!(
      seqSolid > contextSolid.shownSeqRef.current &&
      (isLatestSolid || contextSolid.keyHeldRef.current)
    )) {
      return;
    }
    contextSolid.shownSeqRef.current = seqSolid;
    contextSolid.setDisplayedSrc(displaySourceValueSolid(sourceSolid));
  },
  probeImageSourceSolid = function probeImageSourceSolid(
    sourceSolid: string,
    warmedSolid: LockedHTMLImageElement | undefined,
  ): LockedHTMLImageElement {
    const probeSolid =
      (function resolveProbeImageSolid(): LockedHTMLImageElement {
        if (
          warmedSolid &&
          (warmedSolid.complete || typeof warmedSolid.decode === "function")
        ) {
          return warmedSolid;
        }
        return new Image();
      })();
    Reflect.set(probeSolid, "fetchPriority", "high");
    if (probeSolid !== warmedSolid) {
      Reflect.set(probeSolid, "src", sourceSolid);
    }
    return probeSolid;
  },
  decodeImageAndShowSolid = async function decodeImageAndShowSolid(
    probeSolid: LockedHTMLImageElement,
    showSolid: () => void,
  ): Promise<void> {
    try {
      await probeSolid.decode();
    } catch {
      // A decode failure still reveals the source; the browser paints it.
    }
    showSolid();
  },
  attachProbeRevealListenersSolid = function attachProbeRevealListenersSolid(
    probeSolid: LockedHTMLImageElement,
    showSolid: () => void,
  ): void {
    const revealSolid = function revealSolid(): void {
      probeSolid.removeEventListener("load", revealSolid);
      probeSolid.removeEventListener("error", revealSolid);
      showSolid();
    };
    probeSolid.addEventListener("load", revealSolid);
    probeSolid.addEventListener("error", revealSolid);
  },
  showWhenProbedSolid = function showWhenProbedSolid(
    probeSolid: LockedHTMLImageElement,
    showSolid: () => void,
  ): void {
    if (probeSolid.complete && probeSolid.naturalWidth > 0) {
      showSolid();
      return;
    }
    if (typeof probeSolid.decode === "function") {
      void decodeImageAndShowSolid(probeSolid, showSolid);
      return;
    }
    attachProbeRevealListenersSolid(probeSolid, showSolid);
  },
  scheduleSourceDisplaySolid = function scheduleSourceDisplaySolid(
    sourceSolid: string,
    showSolid: () => void,
  ): void {
    const warmedSolid = getPreloadedImage({ source: sourceSolid });
    if (warmedSolid?.complete === true && warmedSolid.naturalWidth > 0) {
      showSolid();
      return;
    }
    showWhenProbedSolid(
      probeImageSourceSolid(sourceSolid, warmedSolid),
      showSolid,
    );
  },
  incrementRequestSeqSolid = function incrementRequestSeqSolid(
    contextSolid: ShowSequenceContext,
  ): number {
    const nextSeqSolid = contextSolid.requestSeqRef.current + 1;
    contextSolid.requestSeqRef.current = nextSeqSolid;
    return nextSeqSolid;
  },
  runPopoverSourceDisplaySolid = function runPopoverSourceDisplaySolid(
    sourceSolid: string | undefined,
    contextSolid: ShowSequenceContext,
  ): void {
    const seqSolid = incrementRequestSeqSolid(contextSolid),
      showSolid = (): void => {
        showIfLatestSourceSolid(contextSolid, seqSolid, sourceSolid);
      };
    if (sourceSolid === undefined || sourceSolid === "") {
      showSolid();
      return;
    }
    scheduleSourceDisplaySolid(sourceSolid, showSolid);
  },
  popoverImageDisplayModuleSolid = {
    displaySourceValue: displaySourceValueSolid,
    runPopoverSourceDisplay: runPopoverSourceDisplaySolid,
  };

export default popoverImageDisplayModuleSolid;
