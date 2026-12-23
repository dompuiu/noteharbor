import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DesktopTypes from "../types/desktop";

// The per-browser note photo size. It is a display preference only: it sets the
// Grid's minimum card width and never touches the stored Showcase, mirroring the
// Banknotes table state and the active collection id.
const SHOWCASE_PHOTO_SIZE_STORAGE_KEY = "noteharbor.showcasePhotoSize",
  // Small is the default; the pixel values are the grid's minmax() minimum.
  PHOTO_SIZE_OPTIONS: PhotoSizeOption[] = [
    { label: "Small", letter: "S", minWidth: 200, value: "small" },
    { label: "Medium", letter: "M", minWidth: 320, value: "medium" },
    { label: "Large", letter: "L", minWidth: 480, value: "large" },
  ],
  DEFAULT_PHOTO_SIZE: PhotoSize = "small",
  photoSizeValues = new Set<string>(
    PHOTO_SIZE_OPTIONS.map((option) => option.value),
  ),
  isPhotoSize = function isPhotoSize(value: unknown): value is PhotoSize {
    return typeof value === "string" && photoSizeValues.has(value);
  },
  normalizePhotoSize = function normalizePhotoSize(value: unknown): PhotoSize {
    if (isPhotoSize(value)) {
      return value;
    }
    return DEFAULT_PHOTO_SIZE;
  },
  readStoredPhotoSize = function readStoredPhotoSize(): PhotoSize {
    if (typeof window === "undefined") {
      return DEFAULT_PHOTO_SIZE;
    }

    return normalizePhotoSize(
      localStorage.getItem(SHOWCASE_PHOTO_SIZE_STORAGE_KEY),
    );
  },
  writeStoredPhotoSize = function writeStoredPhotoSize(
    photoSize: unknown,
  ): void {
    if (typeof window === "undefined") {
      return;
    }

    localStorage.setItem(
      SHOWCASE_PHOTO_SIZE_STORAGE_KEY,
      normalizePhotoSize(photoSize),
    );
  },
  minWidthForPhotoSize = function minWidthForPhotoSize(
    photoSize: unknown,
  ): number {
    const normalized = normalizePhotoSize(photoSize),
      option = PHOTO_SIZE_OPTIONS.find((entry) => entry.value === normalized);
    return option?.minWidth ?? PHOTO_SIZE_OPTIONS[0].minWidth;
  },
  hasPhotoSizeBridgeMethods = function hasPhotoSizeBridgeMethods(
    bridge: DesktopTypes.NoteHarborDesktop,
  ): bridge is PhotoSizeBridge {
    return (
      typeof bridge.getShowcasePhotoSize === "function" &&
      typeof bridge.setShowcasePhotoSize === "function"
    );
  },
  getDesktopPhotoSizeBridge = function getDesktopPhotoSizeBridge():
    | PhotoSizeBridge
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }

    const bridge = globalThis.noteHarborDesktop;
    if (!bridge || !hasPhotoSizeBridgeMethods(bridge)) {
      return undefined;
    }

    return bridge;
  },
  // Read the remembered size once, then persist every change, so the choice
  // Survives a reload and applies in both view and edit mode.
  usePhotoSize = function usePhotoSize(): readonly [
    PhotoSize,
    Dispatch<SetStateAction<PhotoSize>>,
  ] {
    const [photoSize, setPhotoSize] = useState<PhotoSize>(readStoredPhotoSize),
      // The desktop app serves the web UI from an embedded server on a random
      // Port, so each launch is a fresh `localStorage` origin. Hydrate from the
      // File-backed desktop preference so the choice survives restarts.
      desktopReadyReference = useRef(false),
      initialPhotoSizeReference = useRef(photoSize),
      photoSizeReference = useRef(photoSize);

    useEffect(() => {
      photoSizeReference.current = photoSize;
    });

    useEffect(() => {
      const bridge = getDesktopPhotoSizeBridge();
      if (!bridge) {
        return (): void => {};
      }

      let isCancelled = false;
      {
        const applyHydratedPhotoSize = function applyHydratedPhotoSize(
            value: string | undefined,
          ): void {
            if (isCancelled || value === undefined) {
              return;
            }

            // A change made before hydration finished wins over the stored value.
            const normalized = normalizePhotoSize(value);

            if (
              photoSizeReference.current ===
                initialPhotoSizeReference.current &&
              normalized !== photoSizeReference.current
            ) {
              setPhotoSize(normalized);
            }
          },
          hydratePhotoSize = async function hydratePhotoSize(): Promise<void> {
            try {
              applyHydratedPhotoSize(await bridge.getShowcasePhotoSize());
            } catch {
              // A missing bridge or failed read leaves the local size in place.
            } finally {
              if (!isCancelled) {
                desktopReadyReference.current = true;
              }
            }
          };
        void hydratePhotoSize();
      }

      return (): void => {
        isCancelled = true;
      };
    }, []);

    useEffect(() => {
      writeStoredPhotoSize(photoSize);
      if (!desktopReadyReference.current) {
        return;
      }

      const bridge = getDesktopPhotoSizeBridge();
      if (!bridge) {
        return;
      }

      {
        const persistPhotoSize =
          async function persistPhotoSize(): Promise<void> {
            try {
              await bridge.setShowcasePhotoSize(photoSize);
            } catch {
              // A missing bridge or failed write leaves the stored size unchanged.
            }
          };
        void persistPhotoSize();
      }
    }, [photoSize]);

    return [photoSize, setPhotoSize];
  },
  photoSizeModule = {
    PHOTO_SIZE_OPTIONS,
    isPhotoSize,
    minWidthForPhotoSize,
    normalizePhotoSize,
    usePhotoSize,
  };

type PhotoSize = "small" | "medium" | "large";

interface PhotoSizeOption {
  readonly value: PhotoSize;
  readonly label: string;
  readonly letter: string;
  readonly minWidth: number;
}

type PhotoSizeBridge = DesktopTypes.NoteHarborDesktop & {
  readonly getShowcasePhotoSize: NonNullable<
    DesktopTypes.NoteHarborDesktop["getShowcasePhotoSize"]
  >;
  readonly setShowcasePhotoSize: NonNullable<
    DesktopTypes.NoteHarborDesktop["setShowcasePhotoSize"]
  >;
};

export default photoSizeModule;
