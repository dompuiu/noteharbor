"use no memo";

import type { JSX } from "react";

interface ImageEmptyStateProperties {
  readonly fileName: string;
  readonly imageFailed: boolean;
  readonly onEdit: (() => void) | undefined;
  readonly placeholderText: string | undefined;
}

const ImageFailedCopy = function ImageFailedCopy({
    fileName,
  }: {
    readonly fileName: string;
  }): JSX.Element {
    return (
      <>
        <p className="eyebrow">Image unavailable</p>
        <p>This image file could not be loaded.</p>
        {Boolean(fileName) && (
          <p className="image-popover-empty-file">{fileName}</p>
        )}
      </>
    );
  },
  ImageMissingCopy = function ImageMissingCopy({
    placeholderText,
  }: {
    readonly placeholderText: string | undefined;
  }): JSX.Element {
    return (
      <>
        <p className="eyebrow">No preview</p>
        <p>{placeholderText}</p>
      </>
    );
  },
  ImageEmptyStateCopy = function ImageEmptyStateCopy(
    properties: ImageEmptyStateProperties,
  ): JSX.Element {
    if (properties.imageFailed) {
      return <ImageFailedCopy fileName={properties.fileName} />;
    }
    return <ImageMissingCopy placeholderText={properties.placeholderText} />;
  },
  ImageEmptyState = function ImageEmptyState(
    properties: ImageEmptyStateProperties,
  ): JSX.Element {
    return (
      <div className="image-popover-empty-state">
        <ImageEmptyStateCopy {...properties} />
        {properties.onEdit !== undefined && (
          <button
            className="icon-link"
            onClick={properties.onEdit}
            type="button"
          >
            Edit note
          </button>
        )}
      </div>
    );
  };

export default ImageEmptyState;
