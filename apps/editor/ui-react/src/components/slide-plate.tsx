import { type JSX, type ReactNode, useState } from "react";

interface SlidePlateProperties {
  readonly alt: string;
  readonly fileName?: string;
  readonly failed?: boolean;
  readonly holdFull?: boolean;
  readonly onError: () => void;
  readonly src: string | undefined;
  readonly thumb: string | undefined;
}

// The slide paints the 500px thumbnail immediately and only reveals the crisp
// Preview once it has loaded. A note walk therefore never waits on a large
// Decode, but the settled plate is still sharp. While the walk is moving the
// Crisp layer is not even mounted: every transient note would otherwise start
// Two preview downloads that the next key press throws away. The loaded
// Source is stored rather than a boolean, so a new note resets the layer
// Without an effect and a late load from the previous note cannot win.
//
// A file that is gone (an archive moved between machines, a scrape whose image
// Never landed) keeps the plate's geometry and names what is missing instead
// Of leaving the browser's broken-image glyph inside a mat.
const resolveFullSource = function resolveFullSource(
    source: string | undefined,
    thumb: string | undefined,
  ): string | undefined {
    if (source !== undefined && source.length > 0 && source !== thumb) {
      return source;
    }
    return undefined;
  },
  fullImageContent = function fullImageContent(options: {
    readonly fullLoaded: boolean;
    readonly fullSrc: string | undefined;
    readonly setFailedFullSrc: (source: string | undefined) => void;
    readonly setLoadedFullSrc: (source: string | undefined) => void;
    readonly showFull: boolean;
  }): ReactNode {
    const {
      fullLoaded,
      fullSrc,
      setFailedFullSrc,
      setLoadedFullSrc,
      showFull,
    } = options;
    if (!showFull) {
      return undefined;
    }

    let resolvedClassName = "";
    if (fullLoaded) {
      resolvedClassName = " slide-plate-full--loaded";
    }
    return (
      <>
        <img
          alt=""
          aria-hidden="true"
          className={`slide-plate-full${resolvedClassName}`}
          decoding="async"
          fetchPriority="low"
          key={fullSrc}
          onError={() => {
            setFailedFullSrc(fullSrc);
          }}
          onLoad={() => {
            setLoadedFullSrc(fullSrc);
          }}
          src={fullSrc ?? undefined}
        />
        {!fullLoaded && (
          <span aria-hidden="true" className="image-loading-spinner" />
        )}
      </>
    );
  },
  SlidePlate = function SlidePlate({
    alt,
    fileName,
    failed = false,
    holdFull = false,
    onError,
    src,
    thumb,
  }: SlidePlateProperties): JSX.Element {
    const [loadedFullSource, setLoadedFullSource] = useState<
        string | undefined
      >(),
      [failedFullSource, setFailedFullSource] = useState<string | undefined>();

    if (failed) {
      return (
        <span className="slide-plate slide-plate--unavailable">
          <span className="slide-plate-unavailable-title">
            Image unavailable
          </span>
          <span className="slide-plate-unavailable-file">{fileName}</span>
        </span>
      );
    }
    {
      // The popover covers the room and a walk moves on quickly, so a full scan
      // Still in flight behind either only competes with the plate the reader
      // Opened. Once loaded, keep the layer so closing the preview returns to a
      // Settled plate.
      const fullSource = resolveFullSource(src, thumb),
        fullLoaded = Boolean(fullSource) && loadedFullSource === fullSource,
        fullBroken = Boolean(fullSource) && failedFullSource === fullSource,
        showFull =
          Boolean(fullSource) && !fullBroken && (fullLoaded || !holdFull);

      return (
        <span className="slide-plate">
          <img
            alt={alt}
            className="slide-plate-thumb"
            decoding="async"
            onError={onError}
            src={thumb ?? undefined}
          />
          {fullImageContent({
            fullLoaded,
            fullSrc: fullSource,
            setFailedFullSrc: setFailedFullSource,
            setLoadedFullSrc: setLoadedFullSource,
            showFull,
          })}
        </span>
      );
    }
  };

export default SlidePlate;
