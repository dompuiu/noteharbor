"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type PhotoSizeTypes from "./photo-size-types";

type PhotoSize = PhotoSizeTypes["PhotoSize"];
type PhotoSizeBridge = PhotoSizeTypes["PhotoSizeBridge"];
type PhotoSizeHookDependencies = PhotoSizeTypes["PhotoSizeHookDependencies"];
type PhotoSizeReferences = PhotoSizeTypes["PhotoSizeReferences"];
type PhotoSizeReferencesReference = LockedReferenceObject<PhotoSizeReferences>;

interface HydratePhotoSizeOptions {
  readonly dependencies: PhotoSizeHookDependencies;
  readonly isCancelled: () => boolean;
  readonly references: PhotoSizeReferencesReference;
  readonly setPhotoSize: Dispatch<SetStateAction<PhotoSize>>;
}

const applyHydratedPhotoSize = function applyHydratedPhotoSize(
    value: string | undefined,
    options: HydratePhotoSizeOptions,
  ): void {
    if (options.isCancelled() || value === undefined) {
      return;
    }
    // A change made before hydration finished wins over the stored value.
    const references = options.references.current,
      normalized = options.dependencies.normalizePhotoSize(value);

    if (
      references.photoSizeReference.current ===
        references.initialPhotoSizeReference.current &&
      normalized !== references.photoSizeReference.current
    ) {
      options.setPhotoSize(normalized);
    }
  },
  markDesktopPhotoSizeReady = function markDesktopPhotoSizeReady(
    options: HydratePhotoSizeOptions,
  ): void {
    if (!options.isCancelled()) {
      Reflect.set(
        options.references.current.desktopReadyReference,
        "current",
        true,
      );
    }
  },
  hydrateDesktopPhotoSize = async function hydrateDesktopPhotoSize(
    options: HydratePhotoSizeOptions,
  ): Promise<void> {
    const bridge = options.dependencies.getDesktopPhotoSizeBridge();

    if (!bridge) {
      return;
    }
    try {
      const value = await bridge.getShowcasePhotoSize();

      applyHydratedPhotoSize(value, options);
    } catch {
      // A missing bridge or failed read leaves the local size in place.
    } finally {
      markDesktopPhotoSizeReady(options);
    }
  },
  persistDesktopPhotoSize = async function persistDesktopPhotoSize(
    bridge: PhotoSizeBridge,
    photoSize: PhotoSize,
  ): Promise<void> {
    try {
      await bridge.setShowcasePhotoSize(photoSize);
    } catch {
      // A missing bridge or failed write leaves the stored size unchanged.
    }
  },
  usePhotoSizeReference = function usePhotoSizeReference(
    photoSize: PhotoSize,
    references: PhotoSizeReferencesReference,
  ): void {
    useEffect(() => {
      Reflect.set(references.current.photoSizeReference, "current", photoSize);
    }, [photoSize, references]);
  },
  usePhotoSizeHydration = function usePhotoSizeHydration(
    dependencies: PhotoSizeHookDependencies,
    references: PhotoSizeReferencesReference,
    setPhotoSize: Dispatch<SetStateAction<PhotoSize>>,
  ): void {
    useEffect(() => {
      let isCancelled = false;

      void hydrateDesktopPhotoSize({
        dependencies,
        isCancelled: () => isCancelled,
        references,
        setPhotoSize,
      });
      return (): void => {
        isCancelled = true;
      };
    }, [dependencies, references, setPhotoSize]);
  },
  usePhotoSizePersist = function usePhotoSizePersist(
    photoSize: PhotoSize,
    dependencies: PhotoSizeHookDependencies,
    references: PhotoSizeReferencesReference,
  ): void {
    useEffect(() => {
      dependencies.writeStoredPhotoSize(photoSize);

      if (!references.current.desktopReadyReference.current) {
        return;
      }
      const bridge = dependencies.getDesktopPhotoSizeBridge();

      if (!bridge) {
        return;
      }
      void persistDesktopPhotoSize(bridge, photoSize);
    }, [dependencies, photoSize, references]);
  },
  usePhotoSizeReferences = function usePhotoSizeReferences(
    photoSize: PhotoSize,
  ): PhotoSizeReferencesReference {
    const desktopReadyReference = useRef(false),
      initialPhotoSizeReference = useRef(photoSize),
      photoSizeReference = useRef(photoSize),
      referencesReference = useRef<PhotoSizeReferences>({
        desktopReadyReference,
        initialPhotoSizeReference,
        photoSizeReference,
      });

    return referencesReference;
  },
  usePhotoSize = function usePhotoSize(
    dependencies: PhotoSizeHookDependencies,
  ): readonly [PhotoSize, Dispatch<SetStateAction<PhotoSize>>] {
    const [photoSize, setPhotoSize] = useState<PhotoSize>(
        dependencies.readStoredPhotoSize,
      ),
      references = usePhotoSizeReferences(photoSize);

    usePhotoSizeReference(photoSize, references);
    usePhotoSizeHydration(dependencies, references, setPhotoSize);
    usePhotoSizePersist(photoSize, dependencies, references);

    return [photoSize, setPhotoSize];
  },
  photoSizeHooksModule = {
    usePhotoSize,
  };

export default photoSizeHooksModule;
