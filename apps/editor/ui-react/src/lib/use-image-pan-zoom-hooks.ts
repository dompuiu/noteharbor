"use no memo";

import type { Offset, ViewportPoint } from "./image-pan-zoom-layout";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import imagePanZoomHelpersModule from "./image-pan-zoom-helpers";

interface WheelZoomOptions {
  readonly anchorInViewport: (event: ViewportPoint) => Offset | undefined;
  readonly changeZoom: (direction: number, anchor?: Offset) => void;
  readonly displayedSrc: string | undefined;
  readonly fullLoaded: boolean;
  readonly imageRef: {
    readonly current: LockedHTMLImageElement | null;
  };
}

interface ZoomResetOptions {
  readonly dragRef: { readonly current: unknown };
  readonly noteKey: number;
  readonly setIsDragging: (isValue: boolean) => void;
  readonly setOffset: (value: Offset) => void;
  readonly setZoomScale: (value: number) => void;
}

interface PlateMeasurementOptions {
  readonly displayedSrc: string | undefined;
  readonly imageWrapRef: {
    readonly current: LockedHTMLDivElement | null;
  };
  readonly measureImage: () => void;
  readonly measureViewport: () => void;
  readonly overlayRef: LockedReferenceObject<LockedHTMLElement | null>;
}

const { doesMarkSourceMeasured, noopCleanup, observePlateResize } =
    imagePanZoomHelpersModule,
  handleImageWheel = function handleImageWheel(
    event: LockedDOMWheelEvent,
    options: WheelZoomOptions,
  ): void {
    event.preventDefault();
    if (!options.fullLoaded) {
      return;
    }
    let direction = -1;
    if (event.deltaY < 0) {
      direction = 1;
    }
    options.changeZoom(direction, options.anchorInViewport(event));
  },
  watchImageWheel = function watchImageWheel(
    imageReference: { readonly current: LockedHTMLImageElement | null },
    onWheel: (event: LockedDOMWheelEvent) => void,
  ): () => void {
    const image = imageReference.current;
    image?.addEventListener("wheel", onWheel, { passive: false });
    return (): void => {
      image?.removeEventListener("wheel", onWheel);
    };
  },
  // React delegates `wheel` through a passive root listener, where
  // `preventDefault()` is a no-op (and warns). The image owns a native,
  // Non-passive listener instead so zooming does not also scroll the overlay.
  // The listener is attached once per painted image and reads the latest
  // Handler, so it is never torn down and re-added while zooming.
  useWheelZoom = function useWheelZoom(options: WheelZoomOptions): void {
    const onImageWheel = useEffectEvent((event: LockedDOMWheelEvent): void => {
      handleImageWheel(event, options);
    });

    useEffect(
      () => watchImageWheel(options.imageRef, onImageWheel),
      [options.displayedSrc, options.imageRef],
    );
  },
  useZoomResetOnNoteChange = function useZoomResetOnNoteChange(
    options: ZoomResetOptions,
  ): void {
    const [zoomedNoteKey, setZoomedNoteKey] = useState(options.noteKey);
    if (zoomedNoteKey !== options.noteKey) {
      setZoomedNoteKey(options.noteKey);
      options.setZoomScale(0);
      options.setOffset({ x: 0, y: 0 });
      options.setIsDragging(false);
    }
    useLayoutEffect(() => {
      Reflect.set(options.dragRef, "current", undefined);
    }, [options.dragRef, options.noteKey]);
  },
  hasMeasuredPlateSource = function hasMeasuredPlateSource(
    options: PlateMeasurementOptions,
    lastMeasuredSourceReference: LockedReferenceObject<string | undefined>,
  ): boolean {
    if (options.displayedSrc === undefined || options.displayedSrc === "") {
      Reflect.set(lastMeasuredSourceReference, "current", undefined);
      return false;
    }
    return true;
  },
  measureChangedPlate = function measureChangedPlate(
    options: PlateMeasurementOptions,
    lastMeasuredSourceReference: LockedReferenceObject<string | undefined>,
    measurePlate: (isIncludeImage: boolean) => void,
  ): void {
    const isIncludeImage = doesMarkSourceMeasured(
      lastMeasuredSourceReference,
      options.displayedSrc ?? "",
    );
    measurePlate(isIncludeImage);
  },
  watchPlateMeasurements = function watchPlateMeasurements(
    options: PlateMeasurementOptions,
    lastMeasuredSourceReference: LockedReferenceObject<string | undefined>,
    measurePlate: (isIncludeImage: boolean) => void,
  ): () => void {
    if (!hasMeasuredPlateSource(options, lastMeasuredSourceReference)) {
      return noopCleanup;
    }
    const imageWrap = options.imageWrapRef.current;
    if (!imageWrap) {
      return noopCleanup;
    }
    measureChangedPlate(options, lastMeasuredSourceReference, measurePlate);
    return observePlateResize({
      imageWrap,
      measurePlate,
      overlayRef: options.overlayRef,
    });
  },
  // Measuring is only needed for zoom and the level readout, so let the new
  // Plate paint first. A layout effect here forced a rect read and a second
  // Synchronous render before every page could appear. The overlay is watched
  // Beside the well: zooming pins the well's height, and the observer catches
  // Any size change after a face switch or a window resize.
  usePlateMeasurements = function usePlateMeasurements(
    options: PlateMeasurementOptions,
  ): void {
    const lastMeasuredReference = useRef<string | undefined>(undefined),
      measurePlate = useEffectEvent((isIncludeImage: boolean): void => {
        options.measureViewport();
        if (isIncludeImage) {
          options.measureImage();
        }
      }),
      runMeasurements = useEffectEvent(() =>
        watchPlateMeasurements(options, lastMeasuredReference, measurePlate),
      );

    useEffect(
      () => runMeasurements(),
      [options.displayedSrc, options.imageWrapRef, options.overlayRef],
    );
  },
  useImagePanZoomHooksModule = {
    usePlateMeasurements,
    useWheelZoom,
    useZoomResetOnNoteChange,
  };

export default useImagePanZoomHooksModule;
