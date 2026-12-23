import type { Offset, ViewportPoint } from "./image-pan-zoom-layout";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import imagePanZoomHelpersModule from "./image-pan-zoom-helpers";

const { doesMarkSourceMeasured, noopCleanup, observePlateResize } =
    imagePanZoomHelpersModule,
  useWheelZoom = function useWheelZoom({
    anchorInViewport,
    changeZoom,
    displayedSrc,
    fullLoaded,
    imageRef,
  }: {
    readonly anchorInViewport: (event: ViewportPoint) => Offset | undefined;
    readonly changeZoom: (direction: number, anchor?: Offset) => void;
    readonly displayedSrc: string | undefined;
    readonly fullLoaded: boolean;
    readonly imageRef: { readonly current: LockedHTMLImageElement | null };
  }): void {
    const onImageWheel = useEffectEvent((event: LockedDOMWheelEvent) => {
      event.preventDefault();

      if (!fullLoaded) {
        return;
      }

      let value = -1;
      if (event.deltaY < 0) {
        value = 1;
      }
      changeZoom(value, anchorInViewport(event));
    });

    // React delegates `wheel` through a passive root listener, where
    // `preventDefault()` is a no-op (and warns). The image owns a native,
    // Non-passive listener instead so zooming does not also scroll the overlay.
    // The listener is attached once per painted image and reads the latest
    // Handler, so it is never torn down and re-added while zooming.
    useEffect(() => {
      const image = imageRef.current;

      if (image) {
        image.addEventListener("wheel", onImageWheel, { passive: false });
      }

      return (): void => {
        image?.removeEventListener("wheel", onImageWheel);
      };
    }, [displayedSrc, imageRef]);
  },
  useZoomResetOnNoteChange = function useZoomResetOnNoteChange({
    dragRef,
    noteKey,
    setIsDragging,
    setOffset,
    setZoomScale,
  }: {
    readonly dragRef: { readonly current: unknown };
    readonly noteKey: number;
    readonly setIsDragging: (isValue: boolean) => void;
    readonly setOffset: (value: Offset) => void;
    readonly setZoomScale: (value: number) => void;
  }): void {
    const [zoomedNoteKey, setZoomedNoteKey] = useState(noteKey);
    if (zoomedNoteKey !== noteKey) {
      setZoomedNoteKey(noteKey);
      setZoomScale(0);
      setOffset({ x: 0, y: 0 });
      setIsDragging(false);
    }
    useLayoutEffect(() => {
      Reflect.set(dragRef, "current", undefined);
    }, [dragRef, noteKey]);
  },
  usePlateMeasurements = function usePlateMeasurements({
    displayedSrc,
    imageWrapRef,
    measureImage,
    measureViewport,
    overlayRef,
  }: {
    readonly displayedSrc: string | undefined;
    readonly imageWrapRef: { readonly current: LockedHTMLDivElement | null };
    readonly measureImage: () => void;
    readonly measureViewport: () => void;
    readonly overlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  }): void {
    const lastMeasuredSourceReference = useRef<string | undefined>(undefined),
      measurePlate = useEffectEvent((isIncludeImage: boolean) => {
        measureViewport();
        if (isIncludeImage) {
          measureImage();
        }
      });

    // Measuring is only needed for zoom and the level readout, so let the new
    // Plate paint first. A layout effect here forced a rect read and a second
    // Synchronous render before every page could appear. The overlay is watched
    // Beside the well: zooming pins the well's height, and the observer catches
    // Any size change after a face switch or a window resize.
    useEffect(() => {
      if (displayedSrc === undefined || displayedSrc === "") {
        lastMeasuredSourceReference.current = undefined;
        return noopCleanup;
      }

      const imageWrap = imageWrapRef.current;

      if (!imageWrap) {
        return noopCleanup;
      }

      {
        const isIncludeImage = doesMarkSourceMeasured(
          lastMeasuredSourceReference,
          displayedSrc,
        );
        measurePlate(isIncludeImage);
        return observePlateResize({ imageWrap, measurePlate, overlayRef });
      }
    }, [displayedSrc, imageWrapRef, overlayRef]);
  },
  useImagePanZoomHooksModule = {
    usePlateMeasurements,
    useWheelZoom,
    useZoomResetOnNoteChange,
  };

export default useImagePanZoomHooksModule;
