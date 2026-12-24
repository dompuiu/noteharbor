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

interface FullImageContentOptions {
  readonly failedFullSource: string | undefined;
  readonly fullLoaded: boolean;
  readonly fullSrc: string | undefined;
  readonly loadedFullSource: string | undefined;
  readonly setFailedFullSrc: (source: string | undefined) => void;
  readonly setLoadedFullSrc: (source: string | undefined) => void;
  readonly showFull: boolean;
}

interface PlateFullState {
  readonly fullLoaded: boolean;
  readonly fullSrc: string | undefined;
  readonly showFull: boolean;
}

interface PlateStateOptions {
  readonly failedFullSource: string | undefined;
  readonly holdFull: boolean;
  readonly loadedFullSource: string | undefined;
  readonly src: string | undefined;
  readonly thumb: string | undefined;
}

interface PlateUnavailableProperties {
  readonly fileName: string | undefined;
}

interface SlidePlateImageProperties {
  readonly properties: SlidePlateProperties;
}

interface SlidePlateImageState {
  readonly failedFullSource: string | undefined;
  readonly loadedFullSource: string | undefined;
  readonly setFailedFullSource: (source: string | undefined) => void;
  readonly setLoadedFullSource: (source: string | undefined) => void;
}

interface SlidePlateSurfaceProperties {
  readonly properties: SlidePlateProperties;
  readonly state: SlidePlateImageState;
}

interface PlateThumbProperties {
  readonly alt: string;
  readonly onError: () => void;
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
  fullImageClass = function fullImageClass(isLoaded: boolean): string {
    if (isLoaded) {
      return " slide-plate-full--loaded";
    }
    return "";
  },
  createFullFailHandler = function createFullFailHandler(
    options: FullImageContentOptions,
  ): () => void {
    return (): void => {
      options.setFailedFullSrc(options.fullSrc);
    };
  },
  createFullLoadHandler = function createFullLoadHandler(
    options: FullImageContentOptions,
  ): () => void {
    return (): void => {
      options.setLoadedFullSrc(options.fullSrc);
    };
  },
  FullPlateImage = function FullPlateImage(
    options: FullImageContentOptions,
  ): JSX.Element {
    const elementClass = `slide-plate-full${fullImageClass(options.fullLoaded)}`;
    return (
      <img
        alt=""
        aria-hidden="true"
        className={elementClass}
        decoding="async"
        fetchPriority="low"
        key={options.fullSrc}
        onError={createFullFailHandler(options)}
        onLoad={createFullLoadHandler(options)}
        src={options.fullSrc ?? undefined}
      />
    );
  },
  ImageLoadingSpinner = function ImageLoadingSpinner(): JSX.Element {
    return <span aria-hidden="true" className="image-loading-spinner" />;
  },
  fullImageContent = function fullImageContent(
    options: FullImageContentOptions,
  ): ReactNode {
    if (!options.showFull) {
      return undefined;
    }
    return (
      <>
        <FullPlateImage {...options} />
        {!options.fullLoaded && <ImageLoadingSpinner />}
      </>
    );
  },
  resolvePlateFullState = function resolvePlateFullState(
    options: PlateStateOptions,
  ): PlateFullState {
    const fullSource = resolveFullSource(options.src, options.thumb),
      fullLoaded =
        Boolean(fullSource) && options.loadedFullSource === fullSource,
      fullBroken =
        Boolean(fullSource) && options.failedFullSource === fullSource,
      showFull =
        Boolean(fullSource) && !fullBroken && (fullLoaded || !options.holdFull);
    return { fullLoaded, fullSrc: fullSource, showFull };
  },
  fullImageOptions = function fullImageOptions(
    state: SlidePlateImageState,
    fullState: PlateFullState,
  ): FullImageContentOptions {
    return {
      failedFullSource: state.failedFullSource,
      fullLoaded: fullState.fullLoaded,
      fullSrc: fullState.fullSrc,
      loadedFullSource: state.loadedFullSource,
      setFailedFullSrc: state.setFailedFullSource,
      setLoadedFullSrc: state.setLoadedFullSource,
      showFull: fullState.showFull,
    };
  },
  plateThumbProperties = function plateThumbProperties(
    properties: SlidePlateProperties,
  ): PlateThumbProperties {
    return {
      alt: properties.alt,
      onError: properties.onError,
      thumb: properties.thumb,
    };
  },
  PlateThumb = function PlateThumb({
    alt,
    onError,
    thumb,
  }: PlateThumbProperties): JSX.Element {
    return (
      <img
        alt={alt}
        className="slide-plate-thumb"
        decoding="async"
        onError={onError}
        src={thumb ?? undefined}
      />
    );
  },
  SlidePlateUnavailable = function SlidePlateUnavailable({
    fileName,
  }: PlateUnavailableProperties): JSX.Element {
    return (
      <span className="slide-plate slide-plate--unavailable">
        <span className="slide-plate-unavailable-title">Image unavailable</span>
        <span className="slide-plate-unavailable-file">{fileName}</span>
      </span>
    );
  },
  SlidePlateSurface = function SlidePlateSurface({
    properties,
    state,
  }: SlidePlateSurfaceProperties): JSX.Element {
    const fullState = resolvePlateFullState({
      failedFullSource: state.failedFullSource,
      holdFull: properties.holdFull ?? false,
      loadedFullSource: state.loadedFullSource,
      src: properties.src,
      thumb: properties.thumb,
    });
    return (
      <span className="slide-plate">
        <PlateThumb {...plateThumbProperties(properties)} />
        {fullImageContent(fullImageOptions(state, fullState))}
      </span>
    );
  },
  SlidePlateImage = function SlidePlateImage({
    properties,
  }: SlidePlateImageProperties): JSX.Element {
    const [loadedFullSource, setLoadedFullSource] = useState<
        string | undefined
      >(),
      [failedFullSource, setFailedFullSource] = useState<string | undefined>(),
      state: SlidePlateImageState = {
        failedFullSource,
        loadedFullSource,
        setFailedFullSource,
        setLoadedFullSource,
      };
    return <SlidePlateSurface properties={properties} state={state} />;
  },
  SlidePlate = function SlidePlate(
    properties: SlidePlateProperties,
  ): JSX.Element {
    if (properties.failed === true) {
      return <SlidePlateUnavailable fileName={properties.fileName} />;
    }
    return <SlidePlateImage properties={properties} />;
  };

export default SlidePlate;
