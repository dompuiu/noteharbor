"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import popoverImageDisplayModule from "./popover-image-display";
import slideshowPreviewModule from "./slideshow-preview";

interface FailedImage {
  readonly file: string;
  readonly src: string | undefined;
}

interface PopoverImage {
  readonly displayedSrc: string | undefined;
  readonly failImage: (source: string | undefined) => void;
  readonly fileName: string;
  readonly fullLoaded: boolean;
  readonly hasImage: boolean;
  readonly hasSource: boolean;
  readonly imageFailed: boolean;
  readonly keyHeldRef: LockedReferenceObject<boolean>;
  readonly pageWithKey: (
    event: LockedDOMKeyboardEvent,
    move: () => void,
  ) => void;
}

interface ShowSequenceContext {
  readonly keyHeldRef: LockedReferenceObject<boolean>;
  readonly requestSeqRef: LockedReferenceObject<number>;
  readonly setDisplayedSrc: (source: string | undefined) => void;
  readonly shownSeqRef: LockedReferenceObject<number>;
}

interface UsePopoverImageOptions {
  readonly src: string | undefined;
  readonly thumb: string | undefined;
}

interface PopoverImageReferences {
  readonly keyHeldRef: LockedReferenceObject<boolean>;
  readonly requestSeqRef: LockedReferenceObject<number>;
  readonly shownSeqRef: LockedReferenceObject<number>;
}

interface PopoverImageDisplayState {
  readonly displayedSource: string | undefined;
  readonly failedImage: FailedImage | undefined;
  readonly setDisplayedSource: Dispatch<SetStateAction<string | undefined>>;
  readonly setFailedImage: Dispatch<SetStateAction<FailedImage | undefined>>;
}

interface PopoverImageContext extends ShowSequenceContext {
  readonly setFailedImage: Dispatch<SetStateAction<FailedImage | undefined>>;
  readonly src: string | undefined;
  readonly thumb: string | undefined;
}

interface PopoverImageModel {
  readonly fileName: string;
  readonly fullLoaded: boolean;
  readonly hasImage: boolean;
  readonly hasSource: boolean;
  readonly imageFailed: boolean;
}

const { displaySourceValue, runPopoverSourceDisplay } =
    popoverImageDisplayModule,
  { fileNameFromPath } = slideshowPreviewModule,
  usePopoverImageReferences =
    function usePopoverImageReferences(): PopoverImageReferences {
      const keyHeldReference = useRef(false),
        requestSeqReference = useRef(0),
        shownSeqReference = useRef(0);
      return {
        keyHeldRef: keyHeldReference,
        requestSeqRef: requestSeqReference,
        shownSeqRef: shownSeqReference,
      };
    },
  usePopoverImageDisplayState =
    function usePopoverImageDisplayState(): PopoverImageDisplayState {
      const [displayedSource, setDisplayedSource] = useState<
          string | undefined
        >(),
        [failedImage, setFailedImage] = useState<FailedImage | undefined>();
      return {
        displayedSource,
        failedImage,
        setDisplayedSource,
        setFailedImage,
      };
    },
  usePopoverSourceDisplayEffect = function usePopoverSourceDisplayEffect(
    source: string | undefined,
    context: ShowSequenceContext,
  ): void {
    const { keyHeldRef, requestSeqRef, setDisplayedSrc, shownSeqRef } = context;
    useLayoutEffect(() => {
      runPopoverSourceDisplay(source, {
        keyHeldRef,
        requestSeqRef,
        setDisplayedSrc,
        shownSeqRef,
      });
    }, [keyHeldRef, requestSeqRef, setDisplayedSrc, shownSeqRef, source]);
  },
  useKeyHeldReleaseEffect = function useKeyHeldReleaseEffect(
    keyHeldReference: LockedReferenceObject<boolean>,
  ): void {
    useLayoutEffect(() => {
      const release = function release(): void {
        Reflect.set(keyHeldReference, "current", false);
      };
      addEventListener("keyup", release);
      window.addEventListener("blur", release);
      return (): void => {
        removeEventListener("keyup", release);
        window.removeEventListener("blur", release);
      };
    }, [keyHeldReference]);
  },
  // A broken <img> records the source it was actually asked to paint, so a
  // Late error from the previous page cannot mark the incoming one missing.
  // Only the current page's own scan or thumbnail can fail it, and the
  // Failure is keyed to the canonical full scan the empty state names.
  failPopoverImage = function failPopoverImage(
    context: PopoverImageContext,
    source: string | undefined,
  ): void {
    if (
      source === undefined ||
      source === "" ||
      (source !== context.src && source !== context.thumb)
    ) {
      return;
    }
    context.setFailedImage({
      file: fileNameFromPath(source),
      src: displaySourceValue(context.src),
    });
  },
  isStillDecoding = function isStillDecoding(
    context: PopoverImageContext,
    event: { readonly repeat: boolean },
  ): boolean {
    return (
      event.repeat &&
      context.shownSeqRef.current < context.requestSeqRef.current
    );
  },
  // A held key repeats faster than slow machines decode, so repeats wait for
  // The current image. Otherwise the queued repeats keep paging after release.
  pagePopoverWithKey = function pagePopoverWithKey(
    context: PopoverImageContext,
    event: LockedDOMKeyboardEvent,
    move: () => void,
  ): void {
    if (isStillDecoding(context, event)) {
      event.preventDefault();
      return;
    }
    move();
  },
  derivePopoverImageModel = function derivePopoverImageModel(
    context: PopoverImageContext,
    displayState: PopoverImageDisplayState,
  ): PopoverImageModel {
    const hasSource = Boolean(context.src),
      fullLoaded = hasSource && displayState.displayedSource === context.src,
      imageFailed = hasSource && displayState.failedImage?.src === context.src,
      hasImage = hasSource && !imageFailed;
    let fileName = "";
    if (imageFailed && displayState.failedImage) {
      fileName = displayState.failedImage.file;
    }
    return { fileName, fullLoaded, hasImage, hasSource, imageFailed };
  },
  buildPopoverImageResult = function buildPopoverImageResult(
    context: PopoverImageContext,
    displayState: PopoverImageDisplayState,
  ): PopoverImage {
    const model = derivePopoverImageModel(context, displayState);
    return {
      displayedSrc: displayState.displayedSource,
      failImage: failPopoverImage.bind(undefined, context),
      fileName: model.fileName,
      fullLoaded: model.fullLoaded,
      hasImage: model.hasImage,
      hasSource: model.hasSource,
      imageFailed: model.imageFailed,
      keyHeldRef: context.keyHeldRef,
      pageWithKey: pagePopoverWithKey.bind(undefined, context),
    };
  },
  usePopoverImage = function usePopoverImage(
    options: UsePopoverImageOptions,
  ): PopoverImage {
    const references = usePopoverImageReferences(),
      displayState = usePopoverImageDisplayState(),
      context: PopoverImageContext = {
        ...references,
        setDisplayedSrc: displayState.setDisplayedSource,
        setFailedImage: displayState.setFailedImage,
        src: options.src,
        thumb: options.thumb,
      };
    usePopoverSourceDisplayEffect(options.src, context);
    useKeyHeldReleaseEffect(references.keyHeldRef);
    return buildPopoverImageResult(context, displayState);
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { PopoverImage };

export default usePopoverImage;
