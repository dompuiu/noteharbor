import type { ComponentProps, JSX } from "react";
import slideshowPreviewModule, {
  type PreviewItem,
} from "../lib/slideshow-preview";
import SlidePlate from "./slide-plate";

interface SlideImagesProperties {
  readonly failedSources: Readonly<Set<string>>;
  readonly holdFull: boolean;
  readonly items: readonly PreviewItem[];
  readonly onFail: (source: string) => void;
  readonly onOpen: (kind: string, trigger: LockedHTMLButtonElement) => void;
  readonly onPreload: (item: PreviewItem) => void;
  readonly readOnly: boolean;
}

interface PlateDetails {
  readonly ariaLabel: string;
  readonly failed: boolean;
  readonly fileName: string | undefined;
  readonly title: string;
}

interface SlidePlateContentOptions {
  readonly failed: boolean;
  readonly fileName: string | undefined;
  readonly holdFull: boolean;
  readonly item: PreviewItem;
  readonly onFail: (source: string) => void;
  readonly thumb: string | undefined;
}

interface SlideThumbButtonProperties {
  readonly failedSources: Readonly<Set<string>>;
  readonly holdFull: boolean;
  readonly item: PreviewItem;
  readonly onFail: (source: string) => void;
  readonly onOpen: (kind: string, trigger: LockedHTMLButtonElement) => void;
  readonly onPreload: (item: PreviewItem) => void;
}

type ThumbButtonAttributes = Omit<
  ComponentProps<"button">,
  "children" | "className"
>;

// The room's plate strip. Each face is a button that enlarges the image in the
// Popover; the trigger element is handed back so closing the popover can
// Return focus to it.
const { fileNameFromPath } = slideshowPreviewModule,
  failedPlateDetails = function failedPlateDetails(
    item: PreviewItem,
    thumb: string,
  ): PlateDetails {
    const fileName = fileNameFromPath(thumb) || "Image file";
    return {
      ariaLabel: `${item.label} image unavailable: ${fileName}`,
      failed: true,
      fileName,
      title: "Image unavailable",
    };
  },
  plateDetailsFor = function plateDetailsFor(
    item: PreviewItem,
    failedSources: Readonly<Set<string>>,
  ): PlateDetails {
    const { thumb } = item,
      isFailed = thumb !== undefined && failedSources.has(thumb);
    if (isFailed) {
      return failedPlateDetails(item, thumb);
    }
    return {
      ariaLabel: `Enlarge ${item.label.toLowerCase()} image`,
      failed: false,
      fileName: undefined,
      title: "Click to enlarge",
    };
  },
  createPlateFailHandler = function createPlateFailHandler(
    onFail: (source: string) => void,
    thumb: string,
  ): () => void {
    return (): void => {
      onFail(thumb);
    };
  },
  slidePlateContent = function slidePlateContent(
    options: SlidePlateContentOptions,
  ): JSX.Element {
    if (options.thumb !== undefined && options.thumb !== "") {
      return (
        <SlidePlate
          alt={options.item.alt}
          failed={options.failed}
          fileName={options.fileName}
          holdFull={options.holdFull}
          onError={createPlateFailHandler(options.onFail, options.thumb)}
          src={options.item.slide}
          thumb={options.thumb}
        />
      );
    }
    return <div className="slide-thumb-placeholder">No scraped image yet</div>;
  },
  createThumbOpenHandler = function createThumbOpenHandler(
    item: PreviewItem,
    onOpen: SlideThumbButtonProperties["onOpen"],
  ): (event: LockedReactMouseEvent<LockedHTMLButtonElement>) => void {
    return (event): void => {
      onOpen(item.kind, event.currentTarget);
    };
  },
  createThumbPreloadHandler = function createThumbPreloadHandler(
    item: PreviewItem,
    onPreload: SlideThumbButtonProperties["onPreload"],
  ): () => void {
    return (): void => {
      onPreload(item);
    };
  },
  thumbButtonAttributes = function thumbButtonAttributes(
    properties: SlideThumbButtonProperties,
    details: PlateDetails,
  ): ThumbButtonAttributes {
    return {
      "aria-label": details.ariaLabel,
      disabled: details.failed,
      onClick: createThumbOpenHandler(properties.item, properties.onOpen),
      onFocus: createThumbPreloadHandler(properties.item, properties.onPreload),
      onMouseEnter: createThumbPreloadHandler(
        properties.item,
        properties.onPreload,
      ),
      title: details.title,
    };
  },
  slidePlateContentOptions = function slidePlateContentOptions(
    properties: SlideThumbButtonProperties,
    details: PlateDetails,
  ): SlidePlateContentOptions {
    return {
      failed: details.failed,
      fileName: details.fileName,
      holdFull: properties.holdFull,
      item: properties.item,
      onFail: properties.onFail,
      thumb: properties.item.thumb,
    };
  },
  SlideThumbButton = function SlideThumbButton(
    properties: SlideThumbButtonProperties,
  ): JSX.Element {
    const details = plateDetailsFor(properties.item, properties.failedSources),
      attributes = thumbButtonAttributes(properties, details);
    return (
      <button {...attributes} className="slide-thumb-btn" type="button">
        {slidePlateContent(slidePlateContentOptions(properties, details))}
        <span className="slide-thumb-label">{properties.item.label}</span>
      </button>
    );
  },
  slideEmptyContent = function slideEmptyContent(
    isReadOnly: boolean,
  ): JSX.Element {
    let content = "This note has no images.";
    if (!isReadOnly) {
      content =
        "No images yet. Press E to edit this note and add the front and back.";
    }
    return (
      <div className="slide-empty-state">
        <p className="eyebrow">No images</p>
        <p>{content}</p>
      </div>
    );
  },
  renderSlideThumb = function renderSlideThumb(
    properties: SlideImagesProperties,
    item: PreviewItem,
  ): JSX.Element {
    const returnValue = (
      <SlideThumbButton
        failedSources={properties.failedSources}
        holdFull={properties.holdFull}
        item={item}
        key={item.kind}
        onFail={properties.onFail}
        onOpen={properties.onOpen}
        onPreload={properties.onPreload}
      />
    );
    return returnValue;
  },
  slideImagesContent = function slideImagesContent(
    properties: SlideImagesProperties,
    hasSlideImages: boolean,
  ): JSX.Element | JSX.Element[] {
    if (!hasSlideImages) {
      return slideEmptyContent(properties.readOnly);
    }
    return properties.items.map((item) => {
      const returnValue = renderSlideThumb(properties, item);
      return returnValue;
    });
  },
  SlideImages = function SlideImages(
    properties: SlideImagesProperties,
  ): JSX.Element {
    const hasSlideImages = properties.items.some(
      (item) => item.thumb !== undefined && item.thumb !== "",
    );
    return (
      <div className="slide-images">
        {slideImagesContent(properties, hasSlideImages)}
      </div>
    );
  };

export default SlideImages;
