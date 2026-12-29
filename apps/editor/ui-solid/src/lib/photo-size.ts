/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, import/no-named-export, typescript/promise-function-async, unicorn-js/no-adjacent-block-comments -- Photo size preference owns storage, desktop hydration, and persistence in one controller; jscpd markers wrap the React-parity module. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import showcasePreferenceModule, {
  type ShowcasePreferenceBridge,
} from "./showcase-preference";
import type { Accessor } from "solid-js";

type PhotoSize = "small" | "medium" | "large";

interface PhotoSizeOption {
  readonly label: string;
  readonly letter: string;
  readonly minWidth: number;
  readonly value: PhotoSize;
}

/* jscpd:ignore-start */
const SHOWCASE_PHOTO_SIZE_STORAGE_KEY = "noteharbor.showcasePhotoSize",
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
  /* jscpd:ignore-end */
  minWidthForPhotoSize = function minWidthForPhotoSize(
    photoSize: unknown,
  ): number {
    const normalized = normalizePhotoSize(photoSize),
      option = PHOTO_SIZE_OPTIONS.find((entry) => entry.value === normalized);
    return option?.minWidth ?? PHOTO_SIZE_OPTIONS[0].minWidth;
  },
  getDesktopPhotoSizeBridge = function getDesktopPhotoSizeBridge():
    | ShowcasePreferenceBridge<PhotoSize>
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }
    const bridge = globalThis.noteHarborDesktop,
      { getShowcasePhotoSize, setShowcasePhotoSize } = bridge ?? {};
    if (
      typeof getShowcasePhotoSize !== "function" ||
      typeof setShowcasePhotoSize !== "function"
    ) {
      return undefined;
    }
    return {
      read: (): Promise<string | undefined> => getShowcasePhotoSize(),
      write: async (value: PhotoSize): Promise<void> => {
        await setShowcasePhotoSize(value);
      },
    };
  },
  usePhotoSize = function usePhotoSize(): readonly [
    Accessor<PhotoSize>,
    (value: PhotoSize | ((current: PhotoSize) => PhotoSize)) => void,
  ] {
    return showcasePreferenceModule.useShowcasePreference({
      defaultValue: DEFAULT_PHOTO_SIZE,
      normalize: normalizePhotoSize,
      resolveBridge: getDesktopPhotoSizeBridge,
      storageKey: SHOWCASE_PHOTO_SIZE_STORAGE_KEY,
    });
  },
  photoSizeModule = {
    PHOTO_SIZE_OPTIONS,
    isPhotoSize,
    minWidthForPhotoSize,
    normalizePhotoSize,
    usePhotoSize,
  };

export type { PhotoSize };
export default photoSizeModule;
