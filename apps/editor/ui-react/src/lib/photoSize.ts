import { useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { NoteHarborDesktop } from "../types/desktop";

// The per-browser note photo size. It is a display preference only: it sets the
// grid's minimum card width and never touches the stored Showcase, mirroring the
// Banknotes table state and the active collection id.
const SHOWCASE_PHOTO_SIZE_STORAGE_KEY = "noteharbor.showcasePhotoSize";

type PhotoSize = "small" | "medium" | "large";

interface PhotoSizeOption {
  value: PhotoSize;
  label: string;
  letter: string;
  minWidth: number;
}

type PhotoSizeBridge = NoteHarborDesktop & {
  getShowcasePhotoSize: NonNullable<NoteHarborDesktop["getShowcasePhotoSize"]>;
  setShowcasePhotoSize: NonNullable<NoteHarborDesktop["setShowcasePhotoSize"]>;
};

// Small is the default; the pixel values are the grid's minmax() minimum.
const PHOTO_SIZE_OPTIONS: PhotoSizeOption[] = [
  { value: "small", label: "Small", letter: "S", minWidth: 200 },
  { value: "medium", label: "Medium", letter: "M", minWidth: 320 },
  { value: "large", label: "Large", letter: "L", minWidth: 480 },
];

const DEFAULT_PHOTO_SIZE: PhotoSize = "small";

const photoSizeValues = new Set<string>(
  PHOTO_SIZE_OPTIONS.map((option) => option.value),
);

function isPhotoSize(value: unknown): value is PhotoSize {
  return typeof value === "string" && photoSizeValues.has(value);
}

function normalizePhotoSize(value: unknown): PhotoSize {
  return isPhotoSize(value) ? value : DEFAULT_PHOTO_SIZE;
}

function readStoredPhotoSize(): PhotoSize {
  if (typeof window === "undefined") {
    return DEFAULT_PHOTO_SIZE;
  }

  return normalizePhotoSize(
    window.localStorage.getItem(SHOWCASE_PHOTO_SIZE_STORAGE_KEY),
  );
}

function writeStoredPhotoSize(photoSize: unknown): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    SHOWCASE_PHOTO_SIZE_STORAGE_KEY,
    normalizePhotoSize(photoSize),
  );
}

function minWidthForPhotoSize(photoSize: unknown): number {
  const normalized = normalizePhotoSize(photoSize);
  const option = PHOTO_SIZE_OPTIONS.find((entry) => entry.value === normalized);
  return option?.minWidth ?? PHOTO_SIZE_OPTIONS[0].minWidth;
}

function hasPhotoSizeBridgeMethods(
  bridge: NoteHarborDesktop,
): bridge is PhotoSizeBridge {
  return (
    typeof bridge.getShowcasePhotoSize === "function" &&
    typeof bridge.setShowcasePhotoSize === "function"
  );
}

function getDesktopPhotoSizeBridge(): PhotoSizeBridge | null {
  if (typeof window === "undefined") {
    return null;
  }

  const bridge = window.noteHarborDesktop;
  if (!bridge || !hasPhotoSizeBridgeMethods(bridge)) {
    return null;
  }

  return bridge;
}

// Read the remembered size once, then persist every change, so the choice
// survives a reload and applies in both view and edit mode.
function usePhotoSize(): [PhotoSize, Dispatch<SetStateAction<PhotoSize>>] {
  const [photoSize, setPhotoSize] = useState<PhotoSize>(readStoredPhotoSize);
  // The desktop app serves the web UI from an embedded server on a random
  // port, so each launch is a fresh localStorage origin. Hydrate from the
  // file-backed desktop preference so the choice survives restarts.
  const desktopReadyRef = useRef(false);
  const initialPhotoSizeRef = useRef(photoSize);
  const photoSizeRef = useRef(photoSize);

  useEffect(() => {
    photoSizeRef.current = photoSize;
  });

  useEffect(() => {
    const bridge = getDesktopPhotoSizeBridge();
    if (!bridge) {
      return;
    }

    let cancelled = false;
    bridge
      .getShowcasePhotoSize()
      .then((value) => {
        if (cancelled) {
          return;
        }
        // A change made before hydration finished wins over the stored value.
        if (value !== undefined && value !== null) {
          const normalized = normalizePhotoSize(value);
          if (
            photoSizeRef.current === initialPhotoSizeRef.current &&
            normalized !== photoSizeRef.current
          ) {
            setPhotoSize(normalized);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          desktopReadyRef.current = true;
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    writeStoredPhotoSize(photoSize);
    if (desktopReadyRef.current) {
      getDesktopPhotoSizeBridge()
        ?.setShowcasePhotoSize(photoSize)
        ?.catch(() => {});
    }
  }, [photoSize]);

  return [photoSize, setPhotoSize];
}

export {
  DEFAULT_PHOTO_SIZE,
  PHOTO_SIZE_OPTIONS,
  SHOWCASE_PHOTO_SIZE_STORAGE_KEY,
  getDesktopPhotoSizeBridge,
  isPhotoSize,
  minWidthForPhotoSize,
  normalizePhotoSize,
  usePhotoSize,
};
