/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, import/no-named-export, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-boolean-name, unicorn-js/name-replacements, unicorn/consistent-function-scoping -- Popover image source sequencing and failure state belong together. */
import { createEffect, createSignal, onCleanup, onSettled } from "solid-js";
import popoverImageDisplayModule from "./popover-image-display";
import slideshowPreviewModule from "./slideshow-preview";

interface FailedImage {
  readonly file: string;
  readonly src: string | undefined;
}
interface PopoverImageOptions {
  readonly src: () => string | undefined;
  readonly thumb: () => string | undefined;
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

const { displaySourceValue, runPopoverSourceDisplay } =
    popoverImageDisplayModule,
  { fileNameFromPath } = slideshowPreviewModule,
  usePopoverImage = function usePopoverImage(
    options: PopoverImageOptions,
  ): PopoverImage {
    const [displayedSource, setDisplayedSource] = createSignal<
        string | undefined
      >(),
      [failedImage, setFailedImage] = createSignal<FailedImage | undefined>(),
      keyHeldReference: LockedReferenceObject<boolean> = { current: false },
      requestSeqReference: LockedReferenceObject<number> = { current: 0 },
      shownSeqRef: LockedReferenceObject<number> = { current: 0 },
      hasSource = (): boolean => Boolean(options.src()),
      fullLoaded = (): boolean =>
        hasSource() && displayedSource() === options.src(),
      imageFailed = (): boolean =>
        hasSource() && failedImage()?.src === options.src(),
      hasImage = (): boolean => hasSource() && !imageFailed(),
      failImage = function failImage(source: string | undefined): void {
        if (
          source === undefined ||
          source === "" ||
          (source !== options.src() && source !== options.thumb())
        ) {
          return;
        }
        setFailedImage({
          file: fileNameFromPath(source),
          src: displaySourceValue(options.src()),
        });
      },
      pageWithKey = function pageWithKey(
        event: LockedDOMKeyboardEvent,
        move: () => void,
      ): void {
        if (event.repeat && shownSeqRef.current < requestSeqReference.current) {
          event.preventDefault();
          return;
        }
        move();
      };

    createEffect(
      () => options.src(),
      (source) => {
        runPopoverSourceDisplay(source, {
          keyHeldRef: keyHeldReference,
          requestSeqRef: requestSeqReference,
          setDisplayedSrc: setDisplayedSource,
          shownSeqRef,
        });
      },
    );

    onSettled((): (() => void) => {
      const release = function release(): void {
        keyHeldReference.current = false;
      };
      addEventListener("keyup", release);
      window.addEventListener("blur", release);
      return (): void => {
        removeEventListener("keyup", release);
        window.removeEventListener("blur", release);
      };
    });

    onCleanup((): void => {
      keyHeldReference.current = false;
    });

    return {
      get displayedSrc(): string | undefined {
        return displayedSource();
      },
      failImage,
      get fileName(): string {
        const failed = failedImage();
        if (imageFailed() && failed) {
          return failed.file;
        }
        return "";
      },
      get fullLoaded(): boolean {
        return fullLoaded();
      },
      get hasImage(): boolean {
        return hasImage();
      },
      get hasSource(): boolean {
        return hasSource();
      },
      get imageFailed(): boolean {
        return imageFailed();
      },
      keyHeldRef: keyHeldReference,
      pageWithKey,
    };
  };

export default usePopoverImage;
