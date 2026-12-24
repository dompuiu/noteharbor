import type {
  ActualSizeState,
  Offset,
  ViewportPoint,
} from "./image-pan-zoom-layout";
import type { CSSProperties } from "react";
import type { Direction } from "./keyboard";
import imagePanZoomControllerModule from "./use-image-pan-zoom-controller";

interface ImagePanZoom {
  readonly actualSize: ActualSizeState;
  readonly canZoomIn: boolean;
  readonly canZoomOut: boolean;
  readonly imageRef: LockedReferenceObject<LockedHTMLImageElement | null>;
  readonly imageStyle: CSSProperties | undefined;
  readonly imageWrapClassName: string;
  readonly imageWrapRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly imageWrapStyle: CSSProperties | undefined;
  readonly measureImage: () => void;
  readonly onImagePointerDown: (
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ) => void;
  readonly onImagePointerMove: (
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ) => void;
  readonly onImagePointerUp: (
    event: LockedReactPointerEvent<LockedHTMLImageElement>,
  ) => void;
  readonly panStep: (direction: Direction) => void;
  readonly pannable: boolean;
  readonly resetZoom: () => void;
  readonly showThumb: boolean;
  readonly toggleZoom: (event: ViewportPoint) => void;
  readonly zoomIn: () => void;
  readonly zoomOut: () => void;
  readonly zoomPercent: number;
  readonly zoomTo: (nextScale: number, anchor?: Offset) => void;
  readonly zoomed: boolean;
}

interface Options {
  readonly displayedSrc: string | undefined;
  readonly fullLoaded: boolean;
  readonly hasImage: boolean;
  readonly noteKey: number;
  readonly overlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly src: string | undefined;
  readonly thumb: string | undefined;
}

const { useImagePanZoomController } = imagePanZoomControllerModule,
  useImagePanZoom = function useImagePanZoom(options: Options): ImagePanZoom {
    return useImagePanZoomController(options);
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { ImagePanZoom };

export default useImagePanZoom;
