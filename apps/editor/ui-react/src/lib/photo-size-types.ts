import type DesktopTypes from "../types/desktop";

type PhotoSize = "small" | "medium" | "large";

interface PhotoSizeOption {
  readonly label: string;
  readonly letter: string;
  readonly minWidth: number;
  readonly value: PhotoSize;
}

type PhotoSizeBridge = DesktopTypes.NoteHarborDesktop & {
  readonly getShowcasePhotoSize: NonNullable<
    DesktopTypes.NoteHarborDesktop["getShowcasePhotoSize"]
  >;
  readonly setShowcasePhotoSize: NonNullable<
    DesktopTypes.NoteHarborDesktop["setShowcasePhotoSize"]
  >;
};

interface PhotoSizeReferences {
  readonly desktopReadyReference: LockedReferenceObject<boolean>;
  readonly initialPhotoSizeReference: LockedReferenceObject<PhotoSize>;
  readonly photoSizeReference: LockedReferenceObject<PhotoSize>;
}

interface PhotoSizeHookDependencies {
  readonly getDesktopPhotoSizeBridge: () => PhotoSizeBridge | undefined;
  readonly normalizePhotoSize: (value: unknown) => PhotoSize;
  readonly readStoredPhotoSize: () => PhotoSize;
  readonly writeStoredPhotoSize: (photoSize: unknown) => void;
}

export default interface PhotoSizeTypes {
  readonly PhotoSize: PhotoSize;
  readonly PhotoSizeBridge: PhotoSizeBridge;
  readonly PhotoSizeHookDependencies: PhotoSizeHookDependencies;
  readonly PhotoSizeOption: PhotoSizeOption;
  readonly PhotoSizeReferences: PhotoSizeReferences;
}
